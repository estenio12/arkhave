/**
 * Copyright (c) 2026 Arkhave. Todos os direitos reservados.
 *
 * Este arquivo e seu conteúdo são propriedade exclusiva do projeto Arkhave.
 * É proibida a reprodução, distribuição, modificação ou uso comercial sem
 * autorização prévia por escrito.
 *
 * @file js/global.js
 * @project Arkhave
 * @author: Estenio Garcia
 */

class ArkhaveAudioEngine
{
    #bgMusicVolume = 0.3;
    #uiVolume = 0.3;
    #sfxVolume = 0.2;

    #masterGain = null;
    #bgmGain = null;
    #uiGain = null;
    #sfxGain = null;

    #bgmSource = null;
    #buffers = new Map();

    constructor(fnOnValueChange)
    {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        this.audioCtx = new AudioCtx();

        this.#masterGain = this.audioCtx.createGain();
        this.#masterGain.connect(this.audioCtx.destination);

        this.#bgmGain = this.audioCtx.createGain();
        this.#uiGain = this.audioCtx.createGain();
        this.#sfxGain = this.audioCtx.createGain();

        this.#bgmGain.connect(this.#masterGain);
        this.#uiGain.connect(this.#masterGain);
        this.#sfxGain.connect(this.#masterGain);

        this.onValueChange = fnOnValueChange;
        this.#update(false);
    }

    setBuffer(key, audioBuffer)
    {
        this.#buffers.set(key, audioBuffer);
    }

    playBGM(key, { loop = true } = {})
    {
        const buffer = this.#buffers.get(key);
        if (!buffer) return;

        if (this.#bgmSource)
        {
            try { this.#bgmSource.stop(); } catch {}
            this.#bgmSource.disconnect();
        }

        const src = this.audioCtx.createBufferSource();
        src.buffer = buffer;
        src.loop = loop;
        src.connect(this.#bgmGain);
        src.start();
        this.#bgmSource = src;
    }

    playOneShot(bus, key, { playbackRate = 1, gainScale = 1 } = {})
    {
        const buffer = this.#buffers.get(key);
        if (!buffer) return;

        const targetGain = bus === "ui" ? this.#uiGain : this.#sfxGain;
        const src = this.audioCtx.createBufferSource();
        src.buffer = buffer;
        src.playbackRate.value = playbackRate;

        if (gainScale !== 1)
        {
            const localGain = this.audioCtx.createGain();
            localGain.gain.value = gainScale;
            src.connect(localGain);
            localGain.connect(targetGain);
        }
        else
        {
            src.connect(targetGain);
        }

        src.start();
    }

    #clamp(v)
    {
        const n = Number(v);
        if (Number.isNaN(n)) return 0.5;
        return Math.max(0, Math.min(1, n));
    }

    setBGMusicVolume(value) { this.#bgMusicVolume = this.#clamp(value); this.#update(); }
    setUIVolume(value)      { this.#uiVolume = this.#clamp(value);      this.#update(); }
    setSFXVolume(value)     { this.#sfxVolume = this.#clamp(value);     this.#update(); }

    loadSettings(data = {})
    {
        this.#bgMusicVolume = this.#clamp(data.bgMusicVolume ?? this.#bgMusicVolume);
        this.#uiVolume = this.#clamp(data.uiVolume ?? this.#uiVolume);
        this.#sfxVolume = this.#clamp(data.sfxVolume ?? this.#sfxVolume);
        this.#update(false);
    }

    getSettings()
    {
        return {
            bgMusicVolume: this.#bgMusicVolume,
            uiVolume: this.#uiVolume,
            sfxVolume: this.#sfxVolume
        };
    }

    #update(flush = true)
    {
        const t = this.audioCtx.currentTime;
        this.#bgmGain.gain.setTargetAtTime(this.#bgMusicVolume, t, 0.015);
        this.#uiGain.gain.setTargetAtTime(this.#uiVolume, t, 0.015);
        this.#sfxGain.gain.setTargetAtTime(this.#sfxVolume, t, 0.015);

        if (flush && typeof this.onValueChange === "function")
        {
            this.onValueChange();
        }
    }
}

class ArkhavePopupManager 
{
    #activeCallback = null;
    #abort = null;

    constructor() 
    {
        document.addEventListener("click", (e) => {
            const container = e.target.closest("#popup-container");
            if (!container) return;

            const actionBtn = e.target.closest("[data-popup-action]");
            if (actionBtn) {
                const action = actionBtn.dataset.popupAction;
                this.#finish(action === "confirm");
                return;
            }

            // Clique fora da janela (no backdrop) fecha como cancelar
            if (e.target === container) {
                this.#finish(false);
            }
        });
    }

    open(title, description, { onConfirm = null, onCancel = null } = {}) 
    {
        this.#destroyDom();

        this.#activeCallback = { onConfirm, onCancel };
        this.#abort = new AbortController();

        const markup = `
            <div id="popup-container" class="modal-container popup-container" role="dialog" aria-modal="true">
                <div class="window-ark popup-window">
                    <div class="title-ark title">${title}</div>
                    <div class="content">
                        <div class="display-text">${description}</div>
                        <div class="controls">
                            ${onCancel ? `<button type="button" class="btn-ark btn-ark-content-center btn-ark-cancel" data-popup-action="cancel"><span>Cancelar</span></button>` : ""}
                            ${onConfirm ? `<button type="button" class="btn-ark btn-ark-content-center btn-ark-confirm" data-popup-action="confirm"><span>Confirmar</span></button>` : ""}
                        </div>
                    </div>
                </div>
            </div>
        `;

        document.body.insertAdjacentHTML("afterbegin", markup);

        document.addEventListener("keydown", (e) => {
            if (e.key === "Escape") this.#finish(false);
        }, { signal: this.#abort.signal });
    }

    #finish(confirmed) {
        const callbacks = this.#activeCallback;
        this.#destroyDom();

        if (!callbacks) return;
        if (confirmed) {
            callbacks.onConfirm?.();
        } else {
            callbacks.onCancel?.();
        }
    }

    #destroyDom() {
        this.#abort?.abort();
        this.#abort = null;
        this.#activeCallback = null;
        document.getElementById("popup-container")?.remove();
    }
}

class ArkhaveSettings
{
    #KEY_STORAGE = "#SETTINGS#";
    #speedTyping = 50;
    #darkmode = true;

    constructor()
    {
        this.audio = new ArkhaveAudioEngine(() => this.onValueChange());
    }

    loadReferences()
    {
        this.htmlRefs = {
            volBmg: document.getElementById("vol-bgm"),
            volUi: document.getElementById("vol-ui"),
            volSfx: document.getElementById("vol-sfx"),
            velTyping: document.getElementById("vel-typing"),
            labelBmgPercent: document.getElementById("vol-bmg-percent"),
            labelUiPercent: document.getElementById("vol-ui-percent"),
            labelSfxPercent: document.getElementById("vol-sfx-percent"),
            window: document.getElementById("settings-container"),
        };

        this.htmlRefs.volBmg.addEventListener("input", () => {
            const vol = Number(this.htmlRefs.volBmg.value);
            this.htmlRefs.labelBmgPercent.textContent = `${Math.round(vol * 100)}`;
            globalSettings.audio.setBGMusicVolume(vol);
        });

        this.htmlRefs.volUi.addEventListener("input", () => {
            const vol = Number(this.htmlRefs.volUi.value);
            this.htmlRefs.labelUiPercent.textContent = `${Math.round(vol * 100)}`;
            globalSettings.audio.setBGMusicVolume(vol);
        });

        this.htmlRefs.volSfx.addEventListener("input", () => {
            const vol = Number(this.htmlRefs.volSfx.value);
            this.htmlRefs.labelSfxPercent.textContent = `${Math.round(vol * 100)}`;
            globalSettings.audio.setUIVolume(vol);
        });

        this.htmlRefs.velTyping.addEventListener("input", () => {
            const vol = Number(this.htmlRefs.velTyping.value);
            this.#speedTyping = vol;
        });
    }

    openSettingsWindow()
    {
        this.loadSettings();
        const audio_conf = this.audio.getSettings();
        this.htmlRefs.volBmg.value = audio_conf.bgMusicVolume;
        this.htmlRefs.volUi.value = audio_conf.uiVolume;
        this.htmlRefs.volSfx.value = audio_conf.sfxVolume;
        this.htmlRefs.velTyping.value = Number(this.#speedTyping);
        this.htmlRefs.labelBmgPercent.textContent = `${Math.round(audio_conf.bgMusicVolume * 100)}`;
        this.htmlRefs.labelUiPercent.textContent = `${Math.round(audio_conf.uiVolume * 100)}`;
        this.htmlRefs.labelSfxPercent.textContent = `${Math.round(audio_conf.sfxVolume * 100)}`;
        this.htmlRefs.window.style.display = "flex";
    }

    closeSettingsWindow()
    {
        this.htmlRefs.window.style.display = "none";
        this.onValueChange();
    }

    setSpeedTyping(value)
    {
        this.#speedTyping = value ?? 50;
        this.onValueChange();
    }

    setDarkMode(value)
    {
        this.#darkmode = value === undefined ? true : Boolean(value);
        this.onValueChange();
    }

    getSpeedTyping() { return this.#speedTyping; }
    getDarkMode()    { return this.#darkmode; }

    loadSettings()
    {
        const raw = localStorage.getItem(this.#KEY_STORAGE);
        if (!raw) return;

        const json = JSON.parse(raw);
        if (json.audio) this.audio.loadSettings(json.audio);
        this.#speedTyping = json.speedTyping ?? this.#speedTyping;
        this.#darkmode = json.darkmode ?? this.#darkmode;
    }

    onValueChange()
    {
        const config = {
            audio: this.audio.getSettings(),
            speedTyping: this.#speedTyping,
            darkmode: this.#darkmode
        };

        localStorage.setItem(this.#KEY_STORAGE, JSON.stringify(config));
    }
}


const popupService = new ArkhavePopupManager();
const globalSettings = new ArkhaveSettings();