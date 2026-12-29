// Optional Vulkan caller of a trusted, validated map shader. Read pairs
// of input and expected words in decimal from the Coda reference run.
#include "../../../../lyren/std/shader/vulkan.h"

enum { capacity = 4096 };
static uint32_t inputs[capacity], expected[capacity], shader[262144];
static uint32_t source[capacity], output[capacity];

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
  struct binding bindings[] = {{source, capacity}, {output, capacity}};
  // Overdispatch even for zero. Every inactive element must keep its sentinel.
  uint32_t sizes[] = {0, 1, 63, 64, 65, count};
  for (unsigned k = 0; k < sizeof(sizes) / sizeof(sizes[0]); ++k) {
    uint32_t size = sizes[k];
    if (size > count) continue;
    memcpy(source, inputs, sizeof(inputs));
    for (unsigned i = 0; i < capacity; ++i) output[i] = ~expected[i];
    if (launch(shader, length, size, 1, 1, 1, 2, bindings, k == 0)) return 1;
    for (unsigned i = 0; i < capacity; ++i) {
      uint32_t want = i < size ? expected[i] : ~expected[i];
      if (source[i] != inputs[i] || output[i] != want) {
        fprintf(stderr, "n=%u, i=%u: %08x -> %08x, expected %08x\n",
                size, i, source[i], output[i], want);
        return 1;
      }
    }
    printf("matched %u words and %u sentinels\n", size, capacity - size);
  }
  return 0;
}
