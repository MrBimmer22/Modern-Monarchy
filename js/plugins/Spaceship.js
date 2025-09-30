//=============================================================================
// SpaceShip.js
//=============================================================================
/*:
 * @plugindesc [MV] Tunnel-Minigame mit Schiff, Score, Leben, dynamischer Geschwindigkeit und glatten Kurven
 * @author GPT
 *
 * @param Score Variable ID
 * @desc Variable für Score
 * @default 10
 *
 * @param Lives
 * @desc Anzahl der Leben (Startwert)
 * @default 3
 *
 * @param TunnelWidth
 * @desc Breite der Lücke (Pixel)
 * @default 160
 *
 * @param ScrollSpeed
 * @desc Startgeschwindigkeit des Tunnels
 * @default 4
 *
 * @param Ship Image
 * @desc Dateiname des Schiff-Bildes in /img/pictures (z.B. Ship)
 * @default Ship
 */

(function() {

function Scene_SpaceMinigame() { this.initialize.apply(this, arguments); }
Scene_SpaceMinigame.prototype = Object.create(Scene_Base.prototype);
Scene_SpaceMinigame.prototype.constructor = Scene_SpaceMinigame;

Scene_SpaceMinigame.prototype.initialize = function () {
    Scene_Base.prototype.initialize.call(this);
};

Scene_SpaceMinigame.prototype.create = function () {
    Scene_Base.prototype.create.call(this);
    // --- Fonts vorladen ---
    var preloadArcade = new Bitmap(1, 1);
    preloadArcade.fontFace = "Arcade"; // dein Fontname
    preloadArcade.drawText(".", 0, 0, 1, 1, "left");

    var preloadPixel = new Bitmap(1, 1);
    preloadPixel.fontFace = "Pixel"; // falls du noch eine zweite nutzt
    preloadPixel.drawText(".", 0, 0, 1, 1, "left");

    var pluginName = 'SpaceShip';
    var params = PluginManager.parameters(pluginName);

    this.sendvar = parseInt(params['Score Variable ID']) || 10;
    this.maxLives = parseInt(params['Lives']) || 3;
    this.lives = this.maxLives;
    this.tunnelWidth = parseInt(params['TunnelWidth']) || 160;
    this.scrollSpeed = parseFloat(params['ScrollSpeed']) || 4;
    this.shipImage = String(params['Ship Image'] || "Ship");
    this.started = false;
    // Dynamisches Speed-Up
    this.baseScrollSpeed = this.scrollSpeed;
    this.speedIncrement = 0.01;
    this.maxScrollSpeed = 40;

    this.tunnelSprites = [];
    this.sliceWidth = 32;

    this.score = 0;
    this.gameover = false;

    this.collisionCooldown = 0;      
    this.collisionCooldownMax = 5;

    // Schiff-Frames vorbereiten
this.shipFrames = [
    ImageManager.loadPicture(this.shipImage + ""),
    ImageManager.loadPicture(this.shipImage + "2"),
];

this.shipAnimIndex = 0;
this.shipAnimCounter = 0;
this.shipAnimSpeed = 10; // Geschwindigkeit der Animation (je kleiner, desto schneller)

    
    // Startlücke mittig
    this.holeY = (Graphics.height / 2) - (this.tunnelWidth / 2);

    this.tunnelDirection = 0;
    this.tunnelDirectionCounter = 0;

    // Glättung / Start gerade
    this.startSlicesStraight = 5; // erste Slices gerade
    this.smoothFactor = 0.4; // kleinerer Wert = glattere Kurve

    // Tunnel initial füllen
    var slices = Math.ceil(Graphics.width / this.sliceWidth) + 2;
    for (var i = 0; i < slices; i++) {
        this.addTunnelSlice(i * this.sliceWidth);
    }

    // Schiff
    this.shipsprite = new Sprite(ImageManager.loadPicture(this.shipImage));
    this.shipsprite.x = 80;
    this.shipsprite.y = Graphics.height / 2;
    this.addChild(this.shipsprite);

    // Score-Anzeige
    this.scoreSprite = new Sprite(new Bitmap(200, 32));
    this.scoreSprite.x = (Graphics.width / 2) - 100;
    this.scoreSprite.y = 10;
    this.addChild(this.scoreSprite);

    // Lives-Anzeige
    this.livesSprite = new Sprite(new Bitmap(200, 32));
    this.livesSprite.x = 20;
    this.livesSprite.y = 10;
    this.addChild(this.livesSprite);
};

Scene_SpaceMinigame.prototype.addTunnelSlice = function(x) {
    var bmp = new Bitmap(this.sliceWidth, Graphics.height);
    bmp.fillRect(0, 0, this.sliceWidth, Graphics.height, "#8B4513");

    var holeTop = this.holeY;
    var holeBottom = this.holeY + this.tunnelWidth;

    // Obere und untere Wand
    bmp.fillRect(0, 0, this.sliceWidth, holeTop, "black");
    bmp.fillRect(0, holeBottom, this.sliceWidth, Graphics.height, "black");

    var spr = new Sprite(bmp);
    spr.x = x;
    spr.y = 0;
    this.addChildAt(spr, 0);
    this.tunnelSprites.push(spr);

    spr.holeTop = holeTop;
    spr.holeBottom = holeBottom;

    // Shift nur nach geraden Start-Slices
    if (this.tunnelSprites.length >= this.startSlicesStraight) {
        var maxShift = 24; // Schrittgröße pro Slice
        if (this.tunnelDirectionCounter <= 0) {
            this.tunnelDirection = Math.random() < 0.5 ? 1 : -1;
            this.tunnelDirectionCounter = Math.floor(Math.random() * 5) + 3;
        }

        var shift = Math.floor(Math.random() * maxShift + 1) * this.tunnelDirection;

        // Glätten kumulativ über mehrere Slices
        var newHoleY = this.holeY + shift;
        this.holeY = this.holeY + (newHoleY - this.holeY) * this.smoothFactor;

        this.tunnelDirectionCounter--;
    }

    // Clamp
    if (this.holeY < 20) this.holeY = 20;
    if (this.holeY > Graphics.height - this.tunnelWidth - 20) {
        this.holeY = Graphics.height - this.tunnelWidth - 20;
    }
};

Scene_SpaceMinigame.prototype.update = function() {
    Scene_Base.prototype.update.call(this);
    if (this.gameover) return;

    // --- Startkontrolle ---
    if (!this.started) {
        if (this.startText) {
    this.startText.opacity = 155 + Math.sin(Graphics.frameCount / 20) * 100;
}
        if (Input.isTriggered('ok') || Input.isTriggered('f')) { // Enter oder F
            this.started = true;
        } else {
            // Optional: Text anzeigen „Drücke F oder Enter zum Start“
            if (!this.startText) {

    // --- Text anzeigen ---
    this.startText = new Sprite(new Bitmap(Graphics.width, 48));
this.startText.bitmap.fontFace = "Arcade"; // <- Fontname (muss zum TTF passen!)
this.startText.bitmap.fontSize = 32;       // Schriftgröße
this.startText.bitmap.drawText("Drücke F oder Enter zum Start", 0, 0, Graphics.width, 48, "center");
    this.startText.y = Graphics.height / 2 + 50; // etwas tiefer, damit Platz fürs Logo ist
    this.addChild(this.startText);

    // --- Logo anzeigen ---
    this.logoSprite = new Sprite(ImageManager.loadPicture("Tunneldigger"));
    this.logoSprite.anchor.x = 0.5;
    this.logoSprite.anchor.y = 0.5;
    this.logoSprite.x = Graphics.width / 2;
    this.logoSprite.y = Graphics.height / 2 - 150; // etwas über dem Text
    // --- Vergrößern (1 = 100%, 2 = 200%, usw.)
this.logoSprite.scale.x = 3.0;
this.logoSprite.scale.y = 3.0;

this.addChild(this.logoSprite);
}
            return; // Spiel pausiert noch
        }
    } else {
        // Starttext entfernen, falls vorhanden
        if (this.startText) {
    this.removeChild(this.startText);
    this.startText = null;
}
if (this.logoSprite) {
    this.removeChild(this.logoSprite);
    this.logoSprite = null;
}
    }
    
    // --- Schiff animieren ---
this.shipAnimCounter++;
if (this.shipAnimCounter >= this.shipAnimSpeed) {
    this.shipAnimCounter = 0;
    this.shipAnimIndex = (this.shipAnimIndex + 1) % this.shipFrames.length;
    this.shipsprite.bitmap = this.shipFrames[this.shipAnimIndex];
}
    // --- Rest des Updates wie vorher ---
    this.scrollSpeed += this.speedIncrement;
    if (this.scrollSpeed > this.maxScrollSpeed) this.scrollSpeed = this.maxScrollSpeed;

    if (this.collisionCooldown > 0) this.collisionCooldown--;

    for (var i = this.tunnelSprites.length - 1; i >= 0; i--) {
        var spr = this.tunnelSprites[i];
        spr.x -= this.scrollSpeed;
        if (spr.x + this.sliceWidth < 0) {
            this.removeChild(spr);
            this.tunnelSprites.splice(i, 1);
        }
    }

    while (this.tunnelSprites.length === 0 ||
           this.tunnelSprites[this.tunnelSprites.length - 1].x <= Graphics.width - this.sliceWidth) {
        var nextX = this.tunnelSprites.length === 0 ? 0 : this.tunnelSprites[this.tunnelSprites.length - 1].x + this.sliceWidth;
        this.addTunnelSlice(nextX);
    }

    if (Input.isPressed('up')) this.shipsprite.y -= 3;
    if (Input.isPressed('down')) this.shipsprite.y += 3;

    this.score++;
    this.scoreSprite.bitmap.clear();
    this.scoreSprite.bitmap.drawText("Score: " + this.score, 0, 0, 200, 32, "center");

    this.livesSprite.bitmap.clear();
    this.livesSprite.bitmap.drawText("Lives: " + this.lives, 0, 0, 200, 32, "left");

    this.checkCollision();
};

Scene_SpaceMinigame.prototype.checkCollision = function() {
    var sx = this.shipsprite.x;
    var sy = this.shipsprite.y;
    var sw = this.shipsprite.width;
    var sh = this.shipsprite.height;

    for (var i = 0; i < this.tunnelSprites.length; i++) {
        var spr = this.tunnelSprites[i];
        if (sx + sw > spr.x && sx < spr.x + this.sliceWidth) {
            var holeTop = spr.holeTop;
            var holeBottom = spr.holeBottom;

            if (sy < holeTop) {
                if (this.collisionCooldown === 0) {
                    this.loseLife();
                    AudioManager.playSe({name: "Minigamehit", volume: 90, pitch: 100, pan: 0}); // Sound
                    this.collisionCooldown = this.collisionCooldownMax;
                }
                this.shipsprite.y = holeTop;
            } else if (sy + sh > holeBottom) {
                if (this.collisionCooldown === 0) {
                    this.loseLife();
                    AudioManager.playSe({name: "Minigamehit", volume: 90, pitch: 100, pan: 0}); // Sound
                    this.collisionCooldown = this.collisionCooldownMax;
                }
                this.shipsprite.y = holeBottom - sh;
            }
        }
    }
};

Scene_SpaceMinigame.prototype.loseLife = function() {
    if (this.gameover) return;
    this.lives--;
    if (this.lives <= 0) this.gameOver();
};

Scene_SpaceMinigame.prototype.gameOver = function() {
    this.gameover = true;
    $gameVariables.setValue(this.sendvar, this.score);

    // --- Game Over Sound abspielen ---
    AudioManager.playSe({
        name: "Minigamelost", // Datei aus /audio/se ohne Endung
        volume: 90,
        pitch: 100,
        pan: 0
    });

    var bmp = new Bitmap(Graphics.width, 100);
bmp.fontFace = "Arcade"; // oder der Name deiner Font
bmp.fontSize = 48;       // kannst du anpassen
bmp.textColor = "#640707ff"; // optional: rot oder eine andere Farbe
bmp.drawText("GAME OVER", 0, 0, Graphics.width, 100, "center");
    var spr = new Sprite(bmp);
    spr.y = Graphics.height / 2 - 50;
    this.addChild(spr);

    this.update = function() {
        if (Input.isTriggered('ok') || Input.isTriggered('cancel')) {
            SceneManager.goto(Scene_Map);
        }
    };
};

window.Scene_SpaceMinigame = Scene_SpaceMinigame;

})();