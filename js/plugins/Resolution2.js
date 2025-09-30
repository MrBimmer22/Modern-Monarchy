//=============================================================================
// WindowStarter.js
//=============================================================================
/*:
 * @plugindesc [MV] Setzt die Startfenstergröße (NW.js) unabhängig von interner Resolution.
 * @author GPT
 *
 * @param Start Width
 * @desc Fensterbreite beim Start in Pixel.
 * @default 960
 *
 * @param Start Height
 * @desc Fensterhöhe beim Start in Pixel.
 * @default 540
 *
 * @param Center Window
 * @desc Fenster zentrieren? (true/false)
 * @default true
 *
 * @param Resize Delay
 * @desc Delay in ms bevor resize ausgeführt (manchmal nötig).
 * @default 120
 */

(function() {
    var pluginName = 'WindowStarter';
    var params = PluginManager.parameters(pluginName) || {};
    var startW = Number(params['Start Width'] || 960);
    var startH = Number(params['Start Height'] || 540);
    var centerWin = (params['Center Window'] === 'true' || params['Center Window'] === true);
    var resizeDelay = Number(params['Resize Delay'] || 120);

    var _Scene_Boot_start = Scene_Boot.prototype.start;
    Scene_Boot.prototype.start = function() {
        _Scene_Boot_start.call(this);

        // Nur in NW.js (Desktop-Export / Playtest)
        if (!Utils.isNwjs()) {
            return;
        }

        try {
            // Versuche moderne NW.js API
            var win = null;
            if (typeof nw !== 'undefined' && nw.Window && nw.Window.get) {
                win = nw.Window.get();
            } else {
                // Fallback für ältere MV Builds
                var gui = require('nw.gui');
                if (gui && gui.Window) win = gui.Window.get();
            }

            if (!win) {
                console.warn('[WindowStarter] NW.js window object not found.');
                return;
            }

            // kleine Verzögerung hilft oft, damit das Window-Objekt vollständig bereit ist
            setTimeout(function() {
                try {
                    // Sicherstellen, dass Fenster veränderbar ist
                    if (win.setResizable) win.setResizable(true);

                    // Resize versuchen
                    if (win.resizeTo) {
                        win.resizeTo(startW, startH);
                        console.log('[WindowStarter] resized window to', startW, 'x', startH);
                    } else {
                        console.warn('[WindowStarter] win.resizeTo not available on this NW.js version.');
                    }

                    // optional zentrieren
                    if (centerWin && win.moveTo) {
                        try {
                            var screenW = (screen && screen.availWidth) ? screen.availWidth : window.screen.width;
                            var screenH = (screen && screen.availHeight) ? screen.availHeight : window.screen.height;
                            var newX = Math.round((screenW - startW) / 2);
                            var newY = Math.round((screenH - startH) / 2);
                            win.moveTo(newX, newY);
                            console.log('[WindowStarter] moved window to', newX, newY);
                        } catch (e) {
                            console.warn('[WindowStarter] center failed:', e);
                        }
                    }
                } catch (e) {
                    console.error('[WindowStarter] resize error:', e);
                }
            }, resizeDelay);
        } catch (e) {
            console.error('[WindowStarter] exception:', e);
        }
    };
})();