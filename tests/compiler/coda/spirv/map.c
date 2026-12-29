// Optional Vulkan caller of a trusted, validated map shader. Read pairs
// of input and expected words in decimal from the Coda reference run.
#include "../../../../lyren/std/shader/vulkan.h"

enum { capacity = 4096 };
static uint32_t inputs[capacity], expected[capacity], shader[262144];
static uint32_t source[capacity], output[capacity];

// Change the order of the inputs and the inactive sentinels on the
// second submission so stale data cannot satisfy both checks.
static int replay(struct gpu_session *gpu, size_t length, uint32_t size,
                  uint32_t count, uint32_t turn) {
  struct binding bindings[] = {{source, capacity}, {output, capacity}};
  for (unsigned i = 0; i < capacity; ++i) {
    source[i] = inputs[turn && i < count ? count - 1 - i : i];
    output[i] = ~expected[i] ^ turn;
  }
  if (launch(gpu, shader, length, size, 1, 1, 1, 2, bindings)) return 1;
  for (unsigned i = 0; i < capacity; ++i) {
    unsigned x = turn && i < count ? count - 1 - i : i;
    uint32_t want = i < size ? expected[x] : (~expected[i] ^ turn);
    if (source[i] != inputs[x] || output[i] != want) {
      fprintf(stderr, "n=%u, i=%u: %08x -> %08x, expected %08x\n",
              size, i, source[i], output[i], want);
      return 1;
    }
  }
  return 0;
}

int main(int argc, char **argv) {
  if (argc != 2) return 2;
  FILE *f = fopen(argv[1], "rb");
  if (!f) return 2;
  size_t length = fread(shader, 1, sizeof(shader), f);
  if (!length || length % 4 || fgetc(f) != EOF || ferror(f)) return 2;
  fclose(f);
  uint32_t count = 0;
  int64_t x, y;
  int read;
  while ((read = scanf("%" SCNd64 " %" SCNd64, &x, &y)) == 2) {
    if (count == capacity) return 2;
    inputs[count] = (uint32_t)x;
    expected[count++] = (uint32_t)y;
  }
  if (read != EOF || ferror(stdin) || !count) return 2;
  struct gpu_session gpu = {0};
  // Overdispatch even for zero. Every inactive element must keep its sentinel.
  uint32_t sizes[] = {0, 1, 63, 64, 65, count};
  for (unsigned k = 0; k < sizeof(sizes) / sizeof(sizes[0]); ++k) {
    uint32_t size = sizes[k];
    if (size > count) continue;
    if (replay(&gpu, length, size, count, 0) ||
        replay(&gpu, length, size, count, 1)) {
      close_device(&gpu);
      return 1;
    }
    printf("matched %u words and %u sentinels\n", size, capacity - size);
  }
  close_device(&gpu);
  return 0;
}
