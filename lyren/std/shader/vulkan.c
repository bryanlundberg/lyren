// Optional Vulkan host for a trusted D record from compile_spirv.
// Read decimal words in binding order. Floats travel as their raw bits.
#if defined(__unix__) || defined(__APPLE__)
#define _POSIX_C_SOURCE 200809L
#define LYREN_GPU_SESSION
#include <errno.h>
#include <signal.h>
#include <sys/wait.h>
#include <unistd.h>
#endif
#include "vulkan.h"
#include <ctype.h>

enum { max_count = 1048576, max_shader_words = 1048576 };
static uint32_t shader[max_shader_words];

static int word(uint32_t *out) {
  int c;
  do c = getchar(); while (isspace(c));
  int negative = c == '-';
  if (negative) c = getchar();
  if (!isdigit(c)) return 0;
  uint64_t n = 0;
  do {
    n = n * 10 + (c - '0');
    if (n > (negative ? UINT32_C(2147483648) : UINT32_MAX)) return 0;
    c = getchar();
  } while (isdigit(c));
  if (c != EOF && !isspace(c)) return 0;
  *out = negative ? 0u - (uint32_t)n : (uint32_t)n;
  return 1;
}

// A typed dispatch specializes a seeded reduction to one iteration count.
// Entry numbers refer to the same source unit as the executable.
struct call {
  uint32_t entry, iterations, seed;
};

static int typed_header(FILE *file, struct call *call) {
  uint32_t words[3];
  if (fread(words, 4, 3, file) != 3 || memcmp(words, "LGT1", 4) ||
      !words[1] || words[1] > 4096 || !words[2] || words[2] > max_count)
    return 0;
  call->entry = words[1];
  call->iterations = words[2];
  return 1;
}

// In a session, a Lyren program supplies the data, never the file path,
// shader, launch geometry or buffer capacities.
static int dispatch(struct gpu_session *gpu, const char *path, FILE *request,
                    FILE *reply, const struct call *typed) {
  FILE *f = fopen(path, "rb");
  if (!f) return 2;
  if (typed) {
    struct call record;
    if (!typed_header(f, &record) || record.entry != typed->entry ||
        record.iterations != typed->iterations) {
      fclose(f);
      return 2;
    }
  }
  uint32_t header[16];
  if (fread(header, sizeof(*header), 8, f) != 8) return 2;
  uint32_t n = header[1], tile = 1, height = 1, depth = 1, count;
  uint32_t *words = header + 8, *access = header + 12;
  if (n > max_count) return 2;
  if (!memcmp(header, "LGP2", 4)) {
    if (fread(words, sizeof(*words), 8, f) != 8) return 2;
    height = header[2];
    depth = header[3];
    count = header[4];
    if (!height || !depth || height > 65535 || depth > 65535 ||
        n > max_count / height / depth || !count || count > 4 ||
        !header[5] || header[5] > 4 || header[6] || header[7]) return 2;
    for (uint32_t i = 0; i < 4; ++i) {
      if (i >= count) {
        if (words[i] || access[i]) return 2;
      } else if (!words[i] || words[i] > max_count ||
                 !access[i] || access[i] > 3) return 2;
    }
  } else if (!memcmp(header, "LGP1", 4)) {
    tile = header[2];
    uint32_t inputs = header[3], output = header[4];
    if ((tile != 1 && tile != 2 && tile != 4) ||
        !inputs || inputs > 3 || output > inputs) return 2;
    if (output < inputs && header[5 + output] != 0) return 2;
    count = inputs + (output == inputs);
    for (uint32_t i = 0; i < count; ++i) {
      uint32_t mode = i < inputs ? header[5 + i] : 0;
      if (mode > 2) return 2;
      words[i] = !n || mode == 1 ? 1 : n;
      access[i] = (i < inputs ? 1u : 0u) | (i == output ? 2u : 0u);
    }
  } else return 2;

  size_t length = fread(shader, 1, sizeof(shader), f);
  if (length < 20 || length % 4 || shader[0] != 0x07230203 ||
      fgetc(f) != EOF || ferror(f)) return 2;
  fclose(f);

  if (typed) {
    if (memcmp(header, "LGP2", 4) || count != 2 || n != 64 ||
        height != 1 || depth != 1 || header[5] != 1 ||
        words[0] != 1 || words[1] != 1 || access[0] != 1 || access[1] != 2)
      return 2;
  } else if (request) {
    uint32_t sizes[2], in = 0, out = 0;
    for (uint32_t i = 0; i < count && n; ++i) {
      if (access[i] & 1) in += 4 * words[i];
      if (access[i] & 2) out += 4 * words[i];
    }
    if (fread(sizes, 4, 2, request) != 2 || sizes[0] != in || sizes[1] != out) {
      fprintf(stderr, "GPU dispatch expects %" PRIu32 " input and %" PRIu32
              " output bytes\n", in, out);
      return 2;
    }
  }

  struct binding buffers[4] = {0};
  int status = 2;
  for (uint32_t i = 0; i < count; ++i) {
    uint32_t *data = calloc(words[i], sizeof(*data));
    if (!data) { status = 1; goto done; }
    buffers[i] = (struct binding){data, words[i]};
    if (n && (access[i] & 1)) {
      if (typed) {
        data[0] = typed->seed;
      } else if (request) {
        if (fread(data, 4, words[i], request) != words[i]) goto done;
      } else {
        for (uint32_t j = 0; j < words[i]; ++j)
          if (!word(&data[j])) goto done;
      }
    }
  }
  if (!request && !typed) {
    int c;
    do c = getchar(); while (isspace(c));
    if (c != EOF || ferror(stdin)) goto done;
  }
  status = 1;
  if (n && launch(gpu, shader, length, n, tile, height, depth, count, buffers))
    goto done;
  if (reply && !typed && fputc(0, reply) == EOF) goto done;
  for (uint32_t i = 0; i < count && n; ++i) {
    if (!(access[i] & 2)) continue;
    if (reply) {
      if (fwrite(buffers[i].data, 4, words[i], reply) != words[i]) goto done;
    } else {
      for (uint32_t j = 0; j < words[i]; ++j)
        printf("%" PRIu32 "\n", buffers[i].data[j]);
    }
  }
  FILE *out = reply ? reply : stdout;
  status = fflush(out) || ferror(out);
done:
  for (uint32_t i = 0; i < count; ++i) free(buffers[i].data);
  return status;
}

#ifdef LYREN_GPU_SESSION
// Each call is synchronous. Slot 255 ends the protocol and passes the
// rest of the program's output through. Close both pipes before waiting,
// including on a shape mismatch while the program is still sending data.
static int serve(struct gpu_session *gpu, int count, char **paths,
                 FILE *request, FILE *reply) {
  for (;;) {
    int slot = fgetc(request);
    if (slot == 255) break;
    if (slot < 0 || slot >= count) return 2;
    int status = dispatch(gpu, paths[slot], request, reply, NULL);
    if (status) return status;
  }
  return 0;
}

static int field(FILE *stream, int end, uint32_t *value) {
  uint64_t n = 0;
  int c = fgetc(stream);
  if (!isdigit(c)) return 0;
  do {
    n = n * 10 + (c - '0');
    if (n > UINT32_MAX) return 0;
    c = fgetc(stream);
  } while (isdigit(c));
  *value = (uint32_t)n;
  return c == end;
}

// Reserve ASCII RS for env.std.gpu. Other bytes, including the printed
// result of main, pass through. No shader runs until a complete request.
static int serve_typed(struct gpu_session *gpu, int count, char **paths,
                       FILE *request, FILE *reply) {
  struct call records[255];
  for (int i = 0; i < count; ++i) {
    FILE *f = fopen(paths[i], "rb");
    if (!f) return 2;
    int ok = typed_header(f, &records[i]);
    fclose(f);
    if (!ok) return 2;
    for (int j = 0; j < i; ++j)
      if (records[j].entry == records[i].entry &&
          records[j].iterations == records[i].iterations) return 2;
  }
  int c;
  while ((c = fgetc(request)) != EOF) {
    if (c != 30) {
      if (putchar(c) == EOF) return 1;
      continue;
    }
    struct call call;
    char tag[4];
    if (fread(tag, 1, 4, request) != 4 || memcmp(tag, "GPU ", 4) ||
        !field(request, ' ', &call.entry) ||
        !field(request, ' ', &call.iterations) ||
        !field(request, '\n', &call.seed)) return 2;
    int i = 0;
    while (i < count && (records[i].entry != call.entry ||
           records[i].iterations != call.iterations)) ++i;
    if (i == count) return 2;
    int status = dispatch(gpu, paths[i], NULL, reply, &call);
    if (status) return status;
  }
  return ferror(request) || fflush(stdout);
}

static int session(struct gpu_session *gpu, char **args, int count, int typed) {
  if (count < 1 || count > 255) return 2;
  int input[2], output[2];
  if (pipe(input) || pipe(output)) return 1;
  pid_t pid = fork();
  if (pid < 0) return 1;
  if (!pid) {
    close(input[1]);
    close(output[0]);
    if (dup2(input[0], STDIN_FILENO) < 0 || dup2(output[1], STDOUT_FILENO) < 0)
      _exit(1);
    if (input[0] != STDIN_FILENO) close(input[0]);
    if (output[1] != STDOUT_FILENO) close(output[1]);
    char *program[] = {args[0], typed ? "lyren-gpu-v1" : NULL, NULL};
    execv(program[0], program);
    _exit(1);
  }
  close(input[0]);
  close(output[1]);
  signal(SIGPIPE, SIG_IGN);
  FILE *request = fdopen(output[0], "rb");
  FILE *reply = fdopen(input[1], "wb");
  int status = 1;
  if (request && reply)
    status = typed ? serve_typed(gpu, count, args + 1, request, reply)
                   : serve(gpu, count, args + 1, request, reply);
  if (reply) fclose(reply);
  else close(input[1]);
  if (!status && !typed) {
    int c;
    while ((c = fgetc(request)) != EOF)
      if (putchar(c) == EOF) { status = 1; break; }
    if (ferror(request) || fflush(stdout)) status = 1;
  }
  if (request) fclose(request);
  else close(output[0]);
  int result;
  while (waitpid(pid, &result, 0) < 0)
    if (errno != EINTR) return 1;
  if (status) return status;
  return WIFEXITED(result) ? WEXITSTATUS(result) : 1;
}
#endif

int main(int argc, char **argv) {
  struct gpu_session gpu = {0};
  int status = 2;
  if (argc == 2) status = dispatch(&gpu, argv[1], NULL, NULL, NULL);
#ifdef LYREN_GPU_SESSION
  if (argc >= 4 && !strcmp(argv[1], "--run"))
    status = session(&gpu, argv + 2, argc - 3, 0);
  if (argc >= 4 && !strcmp(argv[1], "--typed"))
    status = session(&gpu, argv + 2, argc - 3, 1);
#endif
  close_device(&gpu);
  return status;
}
