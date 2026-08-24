# Direct folder reading via File System Access API

To handle hundreds of high-resolution vehicle repair photos without exhausting browser memory or requiring full upfront image blob loading, the application uses the Chromium File System Access API (`showDirectoryPicker()`) to read photo files on-demand during layout and export.
