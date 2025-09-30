/*:
 * @plugindesc Deaktiviert das Pixel Movement aus dem Rosedale Collision Altering Plugin,
 * behält aber die Kollisionsfunktionen. Für Nutzung mit Altimit o.Ä.
 * @author ChatGPT
 */

(() => {
    // Standardbewegung von RPG Maker MV wiederherstellen

    Game_Player.prototype.updateMove = function() {
        Game_Character.prototype.updateMove.call(this);
    };

    Game_Player.prototype.moveStraight = function(d) {
        this.setMovementSuccess(this.canPass(this.x, this.y, d));
        if (this.isMovementSucceeded()) {
            this.setDirection(d);
            this.x = $gameMap.roundXWithDirection(this.x, d);
            this.y = $gameMap.roundYWithDirection(this.y, d);
            this._realX = $gameMap.xWithDirection(this.x, this.reverseDir(d));
            this._realY = $gameMap.yWithDirection(this.y, this.reverseDir(d));
            this.increaseSteps();
        } else {
            this.setDirection(d);
            this.checkEventTriggerTouchFront(d);
            return;
        }
    };

    Game_Player.prototype.moveDiagonally = function(horz, vert) {
        this.setMovementSuccess(
            this.canPassDiagonally(this.x, this.y, horz, vert)
        );
        if (this.isMovementSucceeded()) {
            this.x = $gameMap.roundXWithDirection(this.x, horz);
            this.y = $gameMap.roundYWithDirection(this.y, vert);
            this._realX = $gameMap.xWithDirection(this.x, this.reverseDir(horz));
            this._realY = $gameMap.yWithDirection(this.y, this.reverseDir(vert));
            this.increaseSteps();
        }
        this.setDirection(horz);
        if (!this.isMovementSucceeded() && this.canPass(this.x, this.y, horz)) {
            this.setDirection(horz);
        }
    };
})();