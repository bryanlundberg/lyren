// Optional Vulkan caller of a trusted, validated map shader. Read pairs
// of input and expected words in decimal from the Coda reference run.
#include <inttypes.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <vulkan/vulkan.h>

#define CHECK(call) do {                                     \
  VkResult r = (call);                                       \
  if (r != VK_SUCCESS) {                                     \
    fprintf(stderr, "%s returned %d\n", #call, r);            \
    exit(1);                                                 \
  }                                                          \
} while (0)

enum { capacity = 4096, bytes = capacity * sizeof(uint32_t) };
static uint32_t inputs[capacity], expected[capacity], shader[262144];

static int has_portability_subset(VkPhysicalDevice gpu) {
  uint32_t count;
  CHECK(vkEnumerateDeviceExtensionProperties(gpu, NULL, &count, NULL));
  VkExtensionProperties *list = calloc(count, sizeof(*list));
  if (count && !list) exit(1);
  CHECK(vkEnumerateDeviceExtensionProperties(gpu, NULL, &count, list));
  int found = 0;
  for (uint32_t i = 0; i < count; ++i)
    found |= !strcmp(list[i].extensionName, "VK_KHR_portability_subset");
  free(list);
  return found;
}

static uint32_t *buffer(VkPhysicalDevice gpu, VkDevice device,
                        VkBuffer *buf, VkDeviceMemory *memory) {
  VkBufferCreateInfo info = {
    .sType = VK_STRUCTURE_TYPE_BUFFER_CREATE_INFO,
    .size = bytes, .usage = VK_BUFFER_USAGE_STORAGE_BUFFER_BIT,
  };
  CHECK(vkCreateBuffer(device, &info, NULL, buf));
  VkMemoryRequirements req;
  vkGetBufferMemoryRequirements(device, *buf, &req);
  VkPhysicalDeviceMemoryProperties props;
  vkGetPhysicalDeviceMemoryProperties(gpu, &props);
  const uint32_t flags = VK_MEMORY_PROPERTY_HOST_VISIBLE_BIT |
                         VK_MEMORY_PROPERTY_HOST_COHERENT_BIT;
  for (uint32_t i = 0; i < props.memoryTypeCount; ++i) {
    if (!(req.memoryTypeBits & (1u << i)) ||
        (props.memoryTypes[i].propertyFlags & flags) != flags) continue;
    VkMemoryAllocateInfo alloc = {
      .sType = VK_STRUCTURE_TYPE_MEMORY_ALLOCATE_INFO,
      .allocationSize = req.size, .memoryTypeIndex = i,
    };
    CHECK(vkAllocateMemory(device, &alloc, NULL, memory));
    CHECK(vkBindBufferMemory(device, *buf, *memory, 0));
    void *ptr;
    CHECK(vkMapMemory(device, *memory, 0, bytes, 0, &ptr));
    return ptr;
  }
  fprintf(stderr, "This test needs host coherent storage buffers.\n");
  exit(1);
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

  VkApplicationInfo app = {
    .sType = VK_STRUCTURE_TYPE_APPLICATION_INFO, .apiVersion = VK_API_VERSION_1_1,
  };
  VkInstanceCreateInfo instance_info = {
    .sType = VK_STRUCTURE_TYPE_INSTANCE_CREATE_INFO, .pApplicationInfo = &app,
#ifdef __APPLE__
    .flags = VK_INSTANCE_CREATE_ENUMERATE_PORTABILITY_BIT_KHR,
    .enabledExtensionCount = 1,
    .ppEnabledExtensionNames = (const char *[]){VK_KHR_PORTABILITY_ENUMERATION_EXTENSION_NAME},
#endif
  };
  VkInstance instance;
  CHECK(vkCreateInstance(&instance_info, NULL, &instance));
  uint32_t n = 1;
  VkPhysicalDevice gpu;
  VkResult got = vkEnumeratePhysicalDevices(instance, &n, &gpu);
  if ((got != VK_SUCCESS && got != VK_INCOMPLETE) || !n) return 1;
  VkPhysicalDeviceProperties props;
  vkGetPhysicalDeviceProperties(gpu, &props);
  printf("%s (device type %d)\n", props.deviceName, props.deviceType);
  if (props.apiVersion < VK_API_VERSION_1_1) return 1;
  vkGetPhysicalDeviceQueueFamilyProperties(gpu, &n, NULL);
  VkQueueFamilyProperties *families = calloc(n, sizeof(*families));
  if (!families) return 1;
  vkGetPhysicalDeviceQueueFamilyProperties(gpu, &n, families);
  uint32_t family = 0;
  while (family < n && !(families[family].queueFlags & VK_QUEUE_COMPUTE_BIT))
    ++family;
  free(families);
  if (family == n) return 1;
  VkDeviceQueueCreateInfo qi = {
    .sType = VK_STRUCTURE_TYPE_DEVICE_QUEUE_CREATE_INFO, .queueFamilyIndex = family,
    .queueCount = 1, .pQueuePriorities = (float[]){1.0f},
  };
  VkDeviceCreateInfo di = {
    .sType = VK_STRUCTURE_TYPE_DEVICE_CREATE_INFO,
    .queueCreateInfoCount = 1, .pQueueCreateInfos = &qi,
    .enabledExtensionCount = has_portability_subset(gpu),
    .ppEnabledExtensionNames = (const char *[]){"VK_KHR_portability_subset"},
  };
  VkDevice device;
  CHECK(vkCreateDevice(gpu, &di, NULL, &device));
  VkQueue queue;
  vkGetDeviceQueue(device, family, 0, &queue);

  const VkDescriptorType storage = VK_DESCRIPTOR_TYPE_STORAGE_BUFFER;
  const VkShaderStageFlags compute = VK_SHADER_STAGE_COMPUTE_BIT;
  VkDescriptorSetLayoutCreateInfo set_info = {
    .sType = VK_STRUCTURE_TYPE_DESCRIPTOR_SET_LAYOUT_CREATE_INFO, .bindingCount = 2,
    .pBindings = (VkDescriptorSetLayoutBinding[]){
      {0, storage, 1, compute, NULL}, {1, storage, 1, compute, NULL},
    },
  };
  VkDescriptorSetLayout layout;
  CHECK(vkCreateDescriptorSetLayout(device, &set_info, NULL, &layout));
  VkPipelineLayoutCreateInfo pi = {
    .sType = VK_STRUCTURE_TYPE_PIPELINE_LAYOUT_CREATE_INFO,
    .setLayoutCount = 1, .pSetLayouts = &layout, .pushConstantRangeCount = 1,
    .pPushConstantRanges = (VkPushConstantRange[]){{compute, 0, 4}},
  };
  VkPipelineLayout pipeline_layout;
  CHECK(vkCreatePipelineLayout(device, &pi, NULL, &pipeline_layout));
  VkShaderModuleCreateInfo si = {
    .sType = VK_STRUCTURE_TYPE_SHADER_MODULE_CREATE_INFO,
    .codeSize = length, .pCode = shader,
  };
  VkShaderModule module;
  CHECK(vkCreateShaderModule(device, &si, NULL, &module));
  VkComputePipelineCreateInfo ci = {
    .sType = VK_STRUCTURE_TYPE_COMPUTE_PIPELINE_CREATE_INFO,
    .stage = {.sType = VK_STRUCTURE_TYPE_PIPELINE_SHADER_STAGE_CREATE_INFO,
              .stage = compute, .module = module, .pName = "main"},
    .layout = pipeline_layout,
  };
  VkPipeline pipeline;
  CHECK(vkCreateComputePipelines(device, VK_NULL_HANDLE, 1, &ci, NULL, &pipeline));
  VkDescriptorPoolCreateInfo pool_info = {
    .sType = VK_STRUCTURE_TYPE_DESCRIPTOR_POOL_CREATE_INFO,
    .maxSets = 1, .poolSizeCount = 1, .pPoolSizes = (VkDescriptorPoolSize[]){{storage, 2}},
  };
  VkDescriptorPool pool;
  CHECK(vkCreateDescriptorPool(device, &pool_info, NULL, &pool));
  VkDescriptorSetAllocateInfo ai = {
    .sType = VK_STRUCTURE_TYPE_DESCRIPTOR_SET_ALLOCATE_INFO,
    .descriptorPool = pool, .descriptorSetCount = 1, .pSetLayouts = &layout,
  };
  VkDescriptorSet set;
  CHECK(vkAllocateDescriptorSets(device, &ai, &set));
  VkBuffer buffers[2];
  VkDeviceMemory memory[2];
  uint32_t *mapped[2];
  for (uint32_t i = 0; i < 2; ++i) {
    mapped[i] = buffer(gpu, device, &buffers[i], &memory[i]);
    VkWriteDescriptorSet write = {
      .sType = VK_STRUCTURE_TYPE_WRITE_DESCRIPTOR_SET, .dstSet = set, .dstBinding = i,
      .descriptorCount = 1, .descriptorType = storage,
      .pBufferInfo = (VkDescriptorBufferInfo[]){{buffers[i], 0, bytes}},
    };
    vkUpdateDescriptorSets(device, 1, &write, 0, NULL);
  }
  memcpy(mapped[0], inputs, bytes);
  VkCommandPoolCreateInfo cp = {
    .sType = VK_STRUCTURE_TYPE_COMMAND_POOL_CREATE_INFO, .queueFamilyIndex = family,
  };
  VkCommandPool commands;
  CHECK(vkCreateCommandPool(device, &cp, NULL, &commands));
  VkCommandBufferAllocateInfo ca = {
    .sType = VK_STRUCTURE_TYPE_COMMAND_BUFFER_ALLOCATE_INFO, .commandPool = commands,
    .level = VK_COMMAND_BUFFER_LEVEL_PRIMARY, .commandBufferCount = 1,
  };
  VkCommandBuffer cmd;
  CHECK(vkAllocateCommandBuffers(device, &ca, &cmd));

  // Overdispatch even for zero. Every inactive element must keep its sentinel.
  uint32_t sizes[] = {0, 1, 63, 64, 65, count};
  for (unsigned k = 0; k < sizeof(sizes) / sizeof(sizes[0]); ++k) {
    uint32_t size = sizes[k];
    if (size > count) continue;
    for (unsigned i = 0; i < capacity; ++i) mapped[1][i] = ~expected[i];
    CHECK(vkResetCommandPool(device, commands, 0));
    VkCommandBufferBeginInfo begin = {.sType = VK_STRUCTURE_TYPE_COMMAND_BUFFER_BEGIN_INFO};
    CHECK(vkBeginCommandBuffer(cmd, &begin));
    vkCmdBindPipeline(cmd, VK_PIPELINE_BIND_POINT_COMPUTE, pipeline);
    vkCmdBindDescriptorSets(cmd, VK_PIPELINE_BIND_POINT_COMPUTE, pipeline_layout,
                            0, 1, &set, 0, NULL);
    vkCmdPushConstants(cmd, pipeline_layout, compute, 0, 4, &size);
    vkCmdDispatch(cmd, size ? (size + 63) / 64 : 1, 1, 1);
    VkMemoryBarrier barrier = {
      .sType = VK_STRUCTURE_TYPE_MEMORY_BARRIER,
      .srcAccessMask = VK_ACCESS_SHADER_WRITE_BIT, .dstAccessMask = VK_ACCESS_HOST_READ_BIT,
    };
    vkCmdPipelineBarrier(cmd, VK_PIPELINE_STAGE_COMPUTE_SHADER_BIT,
                         VK_PIPELINE_STAGE_HOST_BIT, 0, 1, &barrier, 0, NULL, 0, NULL);
    CHECK(vkEndCommandBuffer(cmd));
    VkSubmitInfo submit = {
      .sType = VK_STRUCTURE_TYPE_SUBMIT_INFO, .commandBufferCount = 1, .pCommandBuffers = &cmd,
    };
    CHECK(vkQueueSubmit(queue, 1, &submit, VK_NULL_HANDLE));
    CHECK(vkQueueWaitIdle(queue));
    for (unsigned i = 0; i < capacity; ++i) {
      uint32_t want = i < size ? expected[i] : ~expected[i];
      if (mapped[0][i] != inputs[i] || mapped[1][i] != want) {
        fprintf(stderr, "n=%u, i=%u: %08x -> %08x, expected %08x\n",
                size, i, mapped[0][i], mapped[1][i], want);
        return 1;
      }
    }
    printf("matched %u words and %u sentinels\n", size, capacity - size);
  }
  vkDestroyCommandPool(device, commands, NULL);
  vkDestroyDescriptorPool(device, pool, NULL);
  for (int i = 0; i < 2; ++i) {
    vkUnmapMemory(device, memory[i]);
    vkDestroyBuffer(device, buffers[i], NULL);
    vkFreeMemory(device, memory[i], NULL);
  }
  vkDestroyPipeline(device, pipeline, NULL);
  vkDestroyShaderModule(device, module, NULL);
  vkDestroyPipelineLayout(device, pipeline_layout, NULL);
  vkDestroyDescriptorSetLayout(device, layout, NULL);
  vkDestroyDevice(device, NULL);
  vkDestroyInstance(instance, NULL);
  return 0;
}
