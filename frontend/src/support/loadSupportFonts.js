let fontLoad;

export function loadSupportFonts() {
  if (!fontLoad) {
    fontLoad = Promise.all([
      import("@fontsource/jetbrains-mono/latin-400.css"),
      import("@fontsource/jetbrains-mono/latin-500.css"),
    ]).catch((error) => {
      fontLoad = null;
      console.error("Could not load Support fonts.", error);
    });
  }
  return fontLoad;
}
