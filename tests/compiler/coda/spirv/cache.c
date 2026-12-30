// Replay trusted four-word scan and sum shaders with real Vulkan calls.
// Count module creation, including injected setup failures before submit.
#include <assert.h>
#include <stdint.h>
#include <vulkan/vulkan.h>

static unsigned attempts, submissions, failures;
static VkResult failure;

static VkResult create(VkDevice device, const VkShaderModuleCreateInfo *info,
                       const void *allocator, VkShaderModule *out) {
  ++attempts;
  if (failures) {
    --failures;
    return failure;
  }
  return vkCreateShaderModule(device, info, allocator, out);
}

static VkResult send_work(VkQueue queue, uint32_t count, const VkSubmitInfo *info,
                          VkFence fence) {
  ++submissions;
  return vkQueueSubmit(queue, count, info, fence);
}

#define vkCreateShaderModule create
#define vkQueueSubmit send_work
#include "../../../../lyren/std/shader/vulkan.h"

static uint32_t shader[2][8192];
static size_t length[2];

static int run(struct gpu_session *s, unsigned sum, unsigned words, uint32_t n) {
  uint32_t input[] = {n, n + 1, UINT32_MAX, n * n};
  uint32_t output[] = {~n, ~n, ~n, ~n};
  struct binding b[] = {{input, 4}, {output, words}};
  if (launch(s, shader[sum], length[sum], 64, 1, 1, 1, 2, b)) return 1;
  uint32_t total = n * (n + 2);
  assert(input[0] == n && input[1] == n + 1 && input[2] == UINT32_MAX &&
         input[3] == n * n);
  if (sum) {
    assert(output[0] == total);
    for (unsigned i = 1; i < words; ++i) assert(output[i] == ~n);
  } else {
    assert(output[0] == n && output[1] == 2 * n + 1 &&
           output[2] == 2 * n && output[3] == total);
  }
  return 0;
}

static void limits(void) {
  struct recording a = {.length = 2097152, .count = 2, .words = {1048576, 1048576}};
  struct recording b = a;
  assert(fits(&a, &b));
  b.length += 4;
  assert(!fits(&a, &b));
  b.length -= 4;
  ++b.words[0];
  assert(!fits(&a, &b));
  b = (struct recording){.count = 2, .chunk = 512, .words = {513, 1, 2}};
  assert(payload(&b) == 4 * (1024 + 1 + 2));
}

int main(int argc, char **argv) {
  if (argc != 3) return 2;
  for (unsigned i = 0; i < 2; ++i) {
    FILE *f = fopen(argv[i + 1], "rb");
    if (!f) return 2;
    length[i] = fread(shader[i], 1, sizeof(shader[i]), f);
    if (!length[i] || length[i] % 4 || fgetc(f) != EOF || ferror(f)) return 2;
    fclose(f);
  }
  limits();
  struct gpu_session s = {0};
  // A and B share their layout, but differ in shader bytes.
  for (unsigned i = 0; i < 32; ++i) {
    assert(!run(&s, 0, 4, i));
    assert(!run(&s, 1, 4, ~i));
  }
  assert(attempts == 2 && submissions == 64);
  // C changes just the size of B's output. A is least recently used.
  assert(!run(&s, 1, 1, 33) && attempts == 3);
  assert(!run(&s, 1, 4, 34) && attempts == 3);
  assert(!run(&s, 0, 4, 35) && attempts == 4);
  failure = VK_ERROR_OUT_OF_DEVICE_MEMORY;
  failures = 1;
  assert(!run(&s, 1, 1, 36) && attempts == 6 && submissions == 68);
  assert(!s.previous.shader);
  failure = VK_ERROR_OUT_OF_HOST_MEMORY;
  failures = 2;
  assert(run(&s, 0, 4, 37) && attempts == 8 && submissions == 68);
  assert(!s.last.shader && !s.previous.shader);
  assert(!run(&s, 1, 4, 38) && attempts == 9);
  // Reuse the sum recording with no host allocation for its output.
  // Only the first word is written. The remaining words held sentinels.
  uint32_t input[] = {8, 9, UINT32_MAX, 64};
  struct binding b[] = {{input, 4}, {NULL, 4}};
  assert(!submit_bindings(&s, shader[1], length[1], 64, 1, 1, 1, 2, b, 0));
  assert(attempts == 9 && submissions == 70);
  assert(s.last.mapped[1][0] == 80);
  for (unsigned i = 1; i < 4; ++i) assert(!s.last.mapped[1][i]);
  failure = VK_ERROR_DEVICE_LOST;
  failures = 1;
  assert(run(&s, 0, 4, 39) && attempts == 10 && submissions == 70);
  close_device(&s);
  assert(!s.last.shader && !s.previous.shader);
  return 0;
}
