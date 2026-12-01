export function createImageEntry(file) {
  return new Promise((resolve) => {
    const preview = URL.createObjectURL(file);
    const probe = new Image();
    probe.onload = () => {
      resolve({
        file,
        name: file.name,
        sizeKB: (file.size / 1024).toFixed(1),
        preview,
        naturalWidth: probe.naturalWidth,
        naturalHeight: probe.naturalHeight
      });
    };
    probe.onerror = () => {
      resolve({
        file,
        name: file.name,
        sizeKB: (file.size / 1024).toFixed(1),
        preview,
        naturalWidth: 0,
        naturalHeight: 0
      });
    };
    probe.src = preview;
  });
}