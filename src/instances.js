// Static objects have immutable local matrices. A camera cut, a changed
// parent transform or a change of LOD can reshuffle a range in either list.
export function slots(mesh, transforms) {
  const order = transforms.slice()
  let first = order.length,
    end = 0
  return {
    mesh,
    append(matrix) {
      const i = mesh.count++
      if (order[i] === matrix) return
      order[i] = matrix
      mesh.setMatrixAt(i, matrix)
      first = Math.min(first, i)
      end = i + 1
    },
    flush() {
      mesh.visible = !!mesh.count
      if (!end) return
      const stream = mesh.instanceMatrix
      // Offscreen instances may have outstanding ranges. Merge those into
      // the next upload in case the renderer skipped the entire parent.
      for (const r of stream.updateRanges) {
        first = Math.min(first, r.start / 16)
        end = Math.max(end, (r.start + r.count) / 16)
      }
      stream.clearUpdateRanges()
      stream.addUpdateRange(first * 16, (end - first) * 16)
      stream.needsUpdate = true
      first = order.length
      end = 0
    },
  }
}

// Moving figures replace the entire active prefix on each update.
export function upload(stream, count) {
  if (!count) return
  stream.clearUpdateRanges()
  stream.addUpdateRange(0, count * stream.itemSize)
  stream.needsUpdate = true
}
