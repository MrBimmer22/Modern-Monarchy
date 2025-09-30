/*:
 * @plugindesc Rotiert die Party per Knopfdruck (Taste X) mit einfachem Nachrücken + Soundeffekt.
 */

(function() {
  // Taste X (Keycode 88) wird auf "rotate" gelegt
  Input.keyMapper[88] = 'rotate';
  
  if (typeof window.crosshairActive === 'undefined') window.crosshairActive = false;

  var _alias_update = Scene_Map.prototype.update;
  Scene_Map.prototype.update = function() {
    _alias_update.call(this);

    // 🔹 Nur erlauben, wenn kein Fadenkreuz aktiv ist
    if (window.crosshairActive) return;

    // 🔹 NEU: Nicht rotieren, wenn Text/Fenster aktiv oder Event läuft
    if ($gameMessage.isBusy() || $gameMap.isEventRunning()) return;

    if (Input.isTriggered('rotate')) {
        if ($gameParty.members().length > 1) {
            // Soundeffekt abspielen
            AudioManager.playSe({name: "Cursor1", pan: 0, pitch: 100, volume: 90});

            // Führenden nach hinten verschieben
            var first = $gameParty._actors.shift();
            $gameParty._actors.push(first);

            // Grafiken aktualisieren
            $gamePlayer.refresh();

            // Follower anstoßen, damit das Nachrücken sichtbar wird
            $gamePlayer.followers().jumpAll(0, 0);
        }
    }
};

  // Zusatz: Alle Follower kurz "ruckeln" lassen, damit das Follow-System sie neu sortiert
  Game_Followers.prototype.jumpAll = function(x, y) {
    this._data.forEach(function(follower) {
      follower.jump(x, y);
    });
  };
})();