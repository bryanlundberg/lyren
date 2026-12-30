// Force each fence outcome independently of the speed of a real queue.
#include <assert.h>
#include <stdint.h>
#include <vulkan/vulkan.h>

static VkResult sent, waited;
static unsigned submissions, waits, destroyed;
static uint64_t duration;
static const VkFence marker = (VkFence)(uintptr_t)1;

static VkResult create(VkDevice device, const VkFenceCreateInfo *info,
                       const void *allocator, VkFence *out) {
  (void)device;
  assert(!allocator && !info->flags);
  assert(info->sType == VK_STRUCTURE_TYPE_FENCE_CREATE_INFO);
  *out = marker;
  return VK_SUCCESS;
}

static VkResult send_work(VkQueue queue, uint32_t count, const VkSubmitInfo *info,
                       VkFence fence) {
  (void)queue;
  assert(count == 1 && info && fence == marker);
  ++submissions;
  return sent;
}

static VkResult wait_for(VkDevice device, uint32_t count, const VkFence *fences,
                         VkBool32 all, uint64_t ns) {
  (void)device;
  assert(count == 1 && fences[0] == marker && all);
  ++waits;
  duration = ns;
  return waited;
}

static void destroy(VkDevice device, VkFence fence, const void *allocator) {
  (void)device;
  assert(fence == marker && !allocator);
  ++destroyed;
}

#define vkCreateFence create
#define vkQueueSubmit send_work
#define vkWaitForFences wait_for
#define vkDestroyFence destroy
#include "../../../../lyren/std/shader/vulkan.h"

static void trial(uint32_t ms, VkResult submission, VkResult completion,
                  int status, int pending) {
  sent = submission;
  waited = completion;
  submissions = waits = destroyed = 0;
  struct gpu_session gpu = {.timeout_ms = &ms};
  VkSubmitInfo info = {.sType = VK_STRUCTURE_TYPE_SUBMIT_INFO};
  assert(submit_timed(&gpu, &info) == status);
  assert(submissions == 1 && waits == (submission == VK_SUCCESS));
  if (waits) assert(duration == UINT64_C(1000000) * ms);
  assert(gpu.pending == (pending ? marker : VK_NULL_HANDLE));
  assert(destroyed == (unsigned)!pending);
}

int main(void) {
  trial(0, VK_SUCCESS, VK_TIMEOUT, 124, 1);
  trial(UINT32_MAX, VK_SUCCESS, VK_SUCCESS, 0, 0);
  trial(1, VK_SUCCESS, VK_ERROR_DEVICE_LOST, 1, 1);
  trial(1, VK_ERROR_DEVICE_LOST, VK_SUCCESS, 1, 0);
  return 0;
}
