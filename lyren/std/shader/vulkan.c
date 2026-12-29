// Optional Vulkan host for a trusted D record from compile_spirv.
// Read decimal words in binding order. Floats travel as their raw bits.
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

int main(int argc, char **argv) {
  if (argc != 2) return 2;
  FILE *f = fopen(argv[1], "rb");
  if (!f) return 2;
  uint32_t header[8];
  if (fread(header, 1, sizeof(header), f) != sizeof(header) ||
      memcmp(header, "LGP1", 4)) return 2;
  uint32_t n = header[1], tile = header[2], inputs = header[3], output = header[4];
  if (n > max_count || (tile != 1 && tile != 2 && tile != 4) ||
      !inputs || inputs > 3 || output > inputs) return 2;
  if (output < inputs && header[5 + output] != 0) return 2;
  size_t length = fread(shader, 1, sizeof(shader), f);
  if (length < 20 || length % 4 || shader[0] != 0x07230203 ||
      fgetc(f) != EOF || ferror(f)) return 2;
  fclose(f);

  struct binding buffers[4];
  uint32_t count = inputs + (output == inputs);
  for (uint32_t i = 0; i < count; ++i) {
    uint32_t mode = i < inputs ? header[5 + i] : 0;
    if (mode > 2) return 2;
    uint32_t words = !n || mode == 1 ? 1 : n;
    uint32_t *data = calloc(words, sizeof(*data));
    if (!data) return 1;
    buffers[i] = (struct binding){data, words};
    if (i < inputs && n)
      for (uint32_t j = 0; j < words; ++j)
        if (!word(&data[j])) return 2;
  }
  int c;
  do c = getchar(); while (isspace(c));
  if (c != EOF || ferror(stdin)) return 2;
  if (n && launch(shader, length, n, tile, count, buffers, 1)) return 1;
  for (uint32_t j = 0; j < n; ++j)
    printf("%" PRIu32 "\n", buffers[output].data[j]);
  for (uint32_t i = 0; i < count; ++i) free(buffers[i].data);
  return fflush(stdout) || ferror(stdout);
}
