// The city is built in local coordinates. Keep one immutable box per span
// of the original index buffer. The input planes already include the local
// transform of the wall, courtyard or market stall being submitted.
namespace {
using U = unsigned;
using V = float __attribute__((ext_vector_type(4)));
constexpr U capacity = 32768, span = 192 * 3;
struct Block { V x0, y0, z0, x1, y1, z1; };
Block boxes[capacity / 4];
V planes[6];
int starts[capacity], counts[capacity];
}
#define EXPORT(name) extern "C" __attribute__((export_name(#name)))
EXPORT(limit) U limit() { return capacity; }
EXPORT(stride) U stride() { return span; }
EXPORT(bounds) Block* bounds() { return boxes; }
EXPORT(clip) V* clip() { return planes; }
EXPORT(offsets) int* offsets() { return starts; }
EXPORT(lengths) int* lengths() { return counts; }

// Emit consecutive visible spans as a single draw. WebGL takes byte offsets
// but counts individual indices. Both 16- and 32-bit index buffers are used.
EXPORT(ranges) int ranges(U base, U length, U bytes) {
  if ((base & 3) || base >= capacity || length > (capacity-base)*span ||
      (bytes != 2 && bytes != 4)) return -1;
  U draws=0, end=0;
  for (U start=0; start<length; start+=4*span) {
    const Block& b = boxes[base/4 + start/(4*span)];
    auto inside = b.x0 == b.x0;
    for (V p : planes) {
      const V x = p.x < 0 ? b.x0 : b.x1;
      const V y = p.y < 0 ? b.y0 : b.y1;
      const V z = p.z < 0 ? b.z0 : b.z1;
      // Keep a margin at shared edges for projection roundoff.
      inside &= x*p.x + y*p.y + z*p.z + p.w >= -.02f;
    }
    U mask = __builtin_wasm_bitmask_i32x4(inside);
    // The common interior case covers four consecutive spans. Append
    // all four at once, including a short final index buffer.
    if (mask == 15) {
      const U remain = length - start;
      const U size = remain < 4*span ? remain : 4*span;
      if (draws && end == start) counts[draws-1] += size;
      else {
        starts[draws] = start*bytes;
        counts[draws++] = size;
      }
      end = start + size;
      continue;
    }
    while (mask) {
      U first = start + __builtin_ctz(mask)*span;
      mask &= mask-1;
      if (first >= length) break;
      const U size = length-first < span ? length-first : span;
      if (draws && end == first) counts[draws-1] += size;
      else {
        starts[draws] = first*bytes;
        counts[draws++] = size;
      }
      end = first+size;
    }
  }
  return draws;
}
