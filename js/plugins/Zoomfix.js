/*:
 * @plugindesc (Fix) Galv Message Styles ↔ MBS MapZoom compatibility
 * @author ChatGPT
 */

(function() {

    var _Window_Message_updateFloatPlacement = Window_Message.prototype.updateFloatPlacement;
    Window_Message.prototype.updateFloatPlacement = function() {

        if (!this._tailSprite) this.createWindowTail();
        if (this.pTarget == null) {
            this._tailSprite.opacity = 0;
            return;
        }

        if (this.openness < 255) this._tailSprite.opacity = 0;

        // Roh-Koordinaten vom Ziel (unskaliert)
        var rawX = this.pTarget.screenX();
        var rawY = this.pTarget.screenY();

        // Angepasste (auf dem Canvas sichtbare) Koordinaten
        var adjX = rawX;
        var adjY = rawY;

        try {
            var scene = SceneManager._scene;
            var spriteset = scene && scene._spriteset;

            if (spriteset && spriteset.scale) {
                // Standard MBS-Verhalten: map wird als Container skaliert
                var sx = spriteset.scale.x || 1.0;
                var sy = spriteset.scale.y || sx;
                var ox = spriteset.x || 0;
                var oy = spriteset.y || 0;
                adjX = ox + rawX * sx;
                adjY = oy + rawY * sy;
            } else if ($gameMap && $gameMap.zoom) {
                // Fallback per $gameMap.zoom (falls Spriteset noch nicht ready)
                adjX = rawX * $gameMap.zoom.x;
                adjY = rawY * $gameMap.zoom.y;
            } else if ($gameScreen && ($gameScreen._zoomScale || $gameScreen._zoomX)) {
                // Fallback für andere Zoom-Plugins (alte Implementationen)
                var zs = $gameScreen._zoomScale || 1.0;
                var zx = $gameScreen._zoomX || 0;
                var zy = $gameScreen._zoomY || 0;
                adjX = (rawX - zx) * zs + zx;
                adjY = (rawY - zy) * zs + zy;
            }
        } catch (e) {
            // im Fehlerfall unverändert nutzen (sicherer Fallback)
            adjX = rawX;
            adjY = rawY;
            // console.warn(e);
        }

        // ursprüngliche Galv-Berechnung, aber mit adjX/adjY
        var posX = adjX - this.width / 2;
        var posY = adjY + this.yOffset;

        if (posX + this.width > Graphics.boxWidth) {
            posX = Graphics.boxWidth - this.width;
        } else if (posX < 0) {
            posX = 0;
        }
        this.x = posX;
        this._tailSprite.x = Math.round(adjX - this.x);

        if (posY + this.height > Graphics.boxHeight) {
            var maxY = Graphics.boxHeight - this.height;
            posY = Math.min(maxY, adjY - Galv.Mstyle.yOffet - this.height);
            this.tailPos = 0;
        } else if (posY < 0) {
            posY = Math.max(adjY + 15, 0);
            this.tailPos = 2;
        } else {
            this.tailPos = $gameMessage._positionType;
        }
        this.y = posY;

        if (this.openness > 200) {
            if (this.tailPos == 1) {
                this._tailSprite.opacity = 0;
            } else if (this.tailPos == 2) {
                this._tailSprite.y = 2;
                this._tailSprite.scale.y = -1;
                this._tailSprite.opacity += 50;
            } else if (this.tailPos == 0) {
                this._tailSprite.scale.y = 1;
                this._tailSprite.y = this.height - 2;
                this._tailSprite.opacity += 50;
            }
        }

        this.updateFloats(this.x, this.width, this.y, this.height);
    };

})();