(function () {
  window.CorteExato = window.CorteExato || {};

  function getPlugins() {
    const cap = window.Capacitor;
    if (!cap || !cap.Plugins) return null;
    return cap.Plugins;
  }

  function isNativeAndroid() {
    const cap = window.Capacitor;
    if (!cap) return false;
    try {
      if (typeof cap.isNativePlatform === 'function' && !cap.isNativePlatform()) return false;
      if (typeof cap.getPlatform === 'function') return cap.getPlatform() === 'android';
    } catch {
      return false;
    }
    return false;
  }

  function syncStatusBar(themeId, bgColor) {
    const plugins = getPlugins();
    if (!plugins || !plugins.StatusBar) return;
    const isDarkTheme = themeId === 'neon' || themeId === 'gold';
    try {
      plugins.StatusBar.setStyle({ style: isDarkTheme ? 'DARK' : 'LIGHT' });
      if (bgColor) {
        plugins.StatusBar.setBackgroundColor({ color: bgColor });
      }
    } catch {
      // ignora em versões sem suporte
    }
  }

  function hideSplash() {
    const plugins = getPlugins();
    if (!plugins || !plugins.SplashScreen) return;
    try {
      plugins.SplashScreen.hide({ fadeOutDuration: 220 });
    } catch {
      // ignora
    }
  }

  function hapticImpact(style = 'LIGHT') {
    const plugins = getPlugins();
    if (plugins && plugins.Haptics && typeof plugins.Haptics.impact === 'function') {
      try {
        plugins.Haptics.impact({ style });
        return true;
      } catch {
        // fallback abaixo
      }
    }
    return false;
  }

  function hapticNotification(type = 'SUCCESS') {
    const plugins = getPlugins();
    if (plugins && plugins.Haptics && typeof plugins.Haptics.notification === 'function') {
      try {
        plugins.Haptics.notification({ type });
        return true;
      } catch {
        // fallback abaixo
      }
    }
    return false;
  }

  function bindBackButton(handler) {
    const plugins = getPlugins();
    if (!plugins || !plugins.App || typeof plugins.App.addListener !== 'function') return;
    try {
      plugins.App.addListener('backButton', () => {
        const consumed = handler();
        if (!consumed && typeof plugins.App.exitApp === 'function') {
          plugins.App.exitApp();
        }
      });
    } catch {
      // ignora
    }
  }

  window.CorteExato.native = {
    isNativeAndroid,
    syncStatusBar,
    hideSplash,
    hapticImpact,
    hapticNotification,
    bindBackButton,
  };
})();
