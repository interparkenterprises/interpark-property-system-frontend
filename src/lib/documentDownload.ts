export function createPreviewUrl(blob: Blob) {
  const url = URL.createObjectURL(blob)
  return { url, dispose: () => URL.revokeObjectURL(url) }
}

export function downloadBlob(blob: Blob, filename: string) {
  const { url, dispose } = createPreviewUrl(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  try {
    link.click()
  } finally {
    link.remove()
    // Let the browser consume the URL before releasing it.
    window.setTimeout(dispose, 1000)
  }
}

export async function createDocumentSnapshot(blob: Blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer())
  return { blob, bytes, ...createPreviewUrl(blob) }
}
