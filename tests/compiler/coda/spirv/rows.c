// Replay a trusted DP tune bundle on one device. Time the same tree
// with and without the split. No driver timing is a pass condition.
#define main vulkan_main
#include "../../../../lyren/std/shader/vulkan.c"
#undef main

static uint32_t input[max_count], output[16384], reference[16384];

static int trial(struct gpu_session *gpu, const struct variant *plan,
                 struct binding *b, uint64_t *elapsed) {
  for (uint32_t j = 0; j < b[1].words; ++j) output[j] = ~reference[j];
  uint64_t start = nanos();
  if (run_rows(gpu, plan, b)) return 1;
  uint64_t end = nanos();
  *elapsed = end - start;
  return !start || end < start ||
         !input_matches(&gpu->last, input) ||
         memcmp(output, reference, 4 * b[1].words);
}

static int compare(struct gpu_session *gpu, struct variant *plans,
                   uint32_t width, uint32_t rows, size_t length) {
  unsigned words = width * rows;
  struct binding b[] = {{input, words}, {output, rows}};
  for (uint32_t i = 0; i < words; ++i) {
    input[i] = ((i + 1) * UINT32_C(2654435769) ^ (i >> 5)) - 13;
    reference[i / width] += input[i];
  }
  // Six warmups, then reverse the order on alternate rounds. A fresh
  // edit in each row rules out a cached result or an omitted upload.
  for (unsigned round = 0; round < 38; ++round) {
    for (uint32_t j = 0; j < rows; ++j) {
      input[j * width + (round * 101 + 17) % width] -= j + 1;
      reference[j] -= j + 1;
    }
    uint64_t times[2];
    for (unsigned i = 0; i < 2; ++i) {
      unsigned k = i ^ (round & 1);
      if (trial(&gpu[k], &plans[2 * k], b, &times[k])) return 1;
    }
    if (round >= 6)
      printf("%u,%u,%u,%" PRIu64 ",%" PRIu64 "\n",
             width, rows, round - 6, times[0], times[1]);
  }
  // The shader bytes and both host bindings stay identical. Reusing the
  // wrong recording would silently measure the previous schedule.
  uint64_t elapsed;
  if (trial(&gpu[0], &plans[2], b, &elapsed) || !gpu[0].last.chunk) return 1;
  if (width % chunk_words) {
    // Corrupt the first pad and a word in the last row. Both must be
    // detected, and the next upload must repair both.
    struct recording *p = &gpu[0].last;
    p->mapped[0][width] = 1;
    if (input_matches(p, input)) return 1;
    p->mapped[0][width] = 0;
    uint32_t stride = (width + chunk_words - 1) / chunk_words * chunk_words;
    ++p->mapped[0][(rows - 1) * stride + width - 1];
    if (input_matches(p, input)) return 1;
    p->mapped[0][width] = 1;
    if (trial(&gpu[0], &plans[2], b, &elapsed)) return 1;
  }
  if (trial(&gpu[0], &plans[0], b, &elapsed) || gpu[0].last.chunk) return 1;
  // Run the actual search and a second call with changed input. A CPU
  // implementation must retain one of the original schedules.
  if (tune(&gpu[0], plans, length, b) || memcmp(output, reference, 4 * rows))
    return 1;
  uint32_t chunk = gpu[0].last.chunk;
  if (gpu[0].cpu && chunk) return 1;
  ++input[words - 1];
  ++reference[rows - 1];
  memset(output, 0, 4 * rows);
  return tune(&gpu[0], plans, length, b) || gpu[0].last.chunk != chunk ||
         memcmp(output, reference, 4 * rows);
}

int main(int argc, char **argv) {
  if (argc != 2) return 2;
  FILE *f = fopen(argv[1], "rb");
  if (!f) return 2;
  uint32_t h[16];
  if (fread(h, 4, 16, f) != 16 || memcmp(h, "LGA1", 4) || h[1] != 64 ||
      !h[2] || h[2] > 16384 || h[3] != 1 || h[4] != 2 ||
      h[8] > max_count || h[8] % h[2] || h[9] != h[2]) return 2;
  size_t length = fread(shader, 1, sizeof(shader), f);
  if (length > 4 * tune_words || length % 4 || fgetc(f) != EOF || ferror(f))
    return 2;
  fclose(f);
  uint32_t width = h[8] / h[2];
  struct variant plans[3];
  if (!variants(plans, length / 4) || !can_split(&plans[0], width)) return 2;
  if (can_split(&plans[0], width + chunk_words)) return 1;
  struct gpu_session gpu[2] = {0};
  int status = compare(gpu, plans, width, h[2], length);
  close_device(&gpu[0]);
  close_device(&gpu[1]);
  return status;
}
