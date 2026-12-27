// jsdom ne connaît pas matchMedia : on simule un ordinateur, avec les animations normales
globalThis.matchMedia = () => ({ matches: false });
