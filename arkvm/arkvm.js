/**
 * Copyright (c) 2026 Arkhave. Todos os direitos reservados.
 *
 * Este arquivo e seu conteúdo são propriedade exclusiva do projeto Arkhave.
 * É proibida a reprodução, distribuição, modificação ou uso comercial sem
 * autorização prévia por escrito.
 *
 * @file arkvm/arkvm.js
 * @project Arkhave
 * @author: Estenio Garcia
 */

class ArkhaveVM
{
    static INS = Object.freeze({
        PRG: "prg",
        HALT: "halt",
        JMP: "jmp",
        SET: "set",
        DEF: "def",
        DEL: "del",
        STR: "str",
        PRT: "prt",
        PRS: "prs",
        CLR: "clr",
        ADD: "add",
        SUB: "sub",
        DIV: "div",
        MUL: "mul",
        POP: "pop",
        CMP: "cmp",
        JPT: "jpt",
        EFDK: "efdk",
        LFDK: "lfdk",
        HFDK: "hfdk",
        DFDK: "dfdk",
        OPT: "opt",
        INP: "inp",
        RET: "ret",
        PUSH: "push",
        LOAD: "load",
        CALL: "call",
        ASK: "ask",
        PRM: "prm",
        WAIT: "wait",
        BKL: "bkl"
    });
    #MAX_JUMP_STACK = 256;
    #typewriterController = null;
    #typeKeys = null;
    #typeTickIndex = 0;

    constructor()
    {
        // # Memória volátio, muda de acordo com os acontecimentos.
        this.state = this.#createState();
        // Armazena todos os texto da história (chave (UUID): valor (texto))
        // Carregado sempre que o programa é selecionado.
        this.bss = [];
        // instructions
        // Carregado sempre que o programa é selecionado.
        this.instructions = [];
        // Armazena o resultado da comparação.
        this.cmp_flag = false;

        // HTML Referencies
        this.htmlRefs = {
            title: document.getElementById("story-title-item"),
            display: document.getElementById("text-display"),
            controls: document.getElementById("opt-controls"),
            dockCloseGame: document.getElementById("dock-close-game"),
        };

        // Labels map
        this.labels = new Map();

        this.#loadKeySounds();
    }

    async loadProgram(file) 
    {
        const res = await fetch(file);
        if (!res.ok)
        {
            console.error(`Falha ao carregar programa: ${file}`);
            onClickGotoPageLoadFail();
            return;
        }

        const raw = await res.text();

        this.labels.clear();
        this.instructions = raw
            .split(/\r?\n/)
            .map(line => line.trim())
            .filter(line => line.length > 0 && !line.startsWith("#"));

        this.instructions?.forEach((e, addr) => {
            if(e.startsWith('[') && e.endsWith(']'))
            {
                const key = e.substring(1, e.length - 1);
                this.labels.set(key, addr);
            }
        });

        this.#run();
    }

    #createState(){
        return {
            // nome do programa
            ID: "untitled",
            // Program counter
            pc: -1,
            // Stack de dados
            dstack: [],
            // JumpStack
            jstack: [],
            // memória
            memory: new Map()
        };
    }

    #saveKey()
    {
        return `arkhave:save:${this.state.ID}`;
    }

    #genUUID()
    {
        if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();

        // Fallback com getRandomValues (UUID v4)
        const bytes = new Uint8Array(16);
        globalThis.crypto.getRandomValues(bytes);
        bytes[6] = (bytes[6] & 0x0f) | 0x40; // versão 4
        bytes[8] = (bytes[8] & 0x3f) | 0x80; // variante RFC 4122

        const hex = [...bytes].map((b) => b.toString(16).padStart(2, "0"));
        return `${hex.slice(0, 4).join("")}-${hex.slice(4, 6).join("")}-${hex.slice(6, 8).join("")}-${hex.slice(8, 10).join("")}-${hex.slice(10).join("")}`;
    }

    #MakeHASH_FNV(str)
    {
        let hash = 0x811c9dc5;
        for (let i = 0; i < str.length; i++) {
            hash ^= str.charCodeAt(i);
            hash = Math.imul(hash, 0x01000193);
        }
        return (hash >>> 0).toString(16).padStart(8, "0");
    }

    #GetSafeNumber(value, default_value = 0)
    {
        return Math.max(default_value, Number(value) || default_value);
    }

    #binOp(fn)
    {
        if (this.state.dstack.length > 1)
        {
            const v1 = this.#GetSafeNumber(this.state.dstack.pop());
            const v2 = this.#GetSafeNumber(this.state.dstack.pop());
            this.state.dstack.push(fn(v2, v1));
        }
    }

    onClickOption(address)
    {
        this.htmlRefs.controls.innerHTML = "";
        this.htmlRefs.display.classList.remove("ask-active-display");
        this.htmlRefs.controls.classList.remove("ask-active-control");
        
        this.state.pc = this.labels.get(address);
        this.#run();
    }

    onSubmitInput(value)
    {   
        this.state.dstack.push(value);

        this.htmlRefs.controls.replaceChildren();
        this.htmlRefs.display.classList.remove("ask-active-display");
        this.htmlRefs.controls.classList.remove("ask-active-control");

        this.#run();
    }

    async #run()
    {
        const INS = ArkhaveVM.INS;
        let running = true;
        while(running)
        {
            // Avança o contador de programa
            this.state.pc++;

            if (this.state.pc >= this.instructions.length) break;

            const CMD = this.#fetchDecode();
            if(!CMD) continue;

            switch(CMD[0])
            {
                case INS.PRG:
                {
                    this.state.ID = this.#MakeHASH_FNV(CMD[1]);
                    this.htmlRefs.title.textContent = CMD[1];
                    break;
                }
                
                case INS.JMP:
                {
                    this.state.pc = Number(this.labels.get(CMD[1]));
                    continue;
                }

                case INS.WAIT:
                {
                    await new Promise((resolve) => {
                        setTimeout(resolve, this.#GetSafeNumber(CMD[1]));
                    });
                    break;
                }

                case INS.BKL:
                {
                    const content = "\n".repeat(this.#GetSafeNumber(CMD[1], 1));
                    await this.#display(content);
                    break;
                }

                case INS.SET:
                {
                    this.state.memory.set(CMD[1], CMD[2]);
                    break;
                }

                case INS.DEF:
                {
                    this.bss.push(CMD[1]);
                    break;   
                }

                case INS.DEL:
                {
                    this.state.memory.delete(CMD[1]);
                    break;   
                }

                case INS.STR:
                {
                    const size = this.state.dstack.length;
                    if(size > 0)
                    {
                        const data = this.state.dstack.pop();
                        this.state.memory.set(CMD[1], data);
                    }
                    break;   
                }

                case INS.PRT:
                {
                    if(this.bss.length <= 0) throw new Error("Lista de textos está vazia!");
                    const txt = this.bss[Number(CMD[1])];
                    await this.#display(txt);
                    break;   
                }

                case INS.PRM:
                {
                    const data = this.state.memory.get(CMD[1]);
                    if(!data) throw new Error(`Não existe uma variável com este nome '${CMD[1]}' na memória.`);
                    await this.#display(data);
                    break;
                }

                case INS.PRS:
                {
                    const size = this.state.dstack.length;
                    if(size > 0)
                    {
                        const data = this.state.dstack[size - 1];
                        await this.#display(data);
                    }
                    break;
                }

                case INS.CLR:
                {
                    this.htmlRefs.display.textContent = "";
                    break;
                }

                case INS.ADD: this.#binOp((a, b) => a + b); break;
                case INS.SUB: this.#binOp((a, b) => a - b); break;
                case INS.MUL: this.#binOp((a, b) => a * b); break;
                case INS.DIV: this.#binOp((a, b) => a / (b === 0 ? 1 : b)); break;

                case INS.POP:
                {
                    if(this.state.dstack.length > 0) this.state.dstack.pop();
                    break;
                }

                case INS.CMP:
                {
                    const size = this.state.dstack.length;
                    if (size > 1)
                    {
                        const v1 = this.state.dstack[size - 2];
                        const v2 = this.state.dstack[size - 1];
                        const op = CMD[1];

                        const OPS = {
                            eq:   (a, b) => a === b,
                            neq:  (a, b) => a !== b,
                            lt:   (a, b) => Number(a) < Number(b),
                            lteq: (a, b) => Number(a) <= Number(b),
                            gt:   (a, b) => Number(a) > Number(b),
                            gteq: (a, b) => Number(a) >= Number(b),
                        };

                        this.cmp_flag = OPS[op] ? OPS[op](v1, v2) : false;
                    }
                    break;
                }

                case INS.JPT:
                {
                    const flag = Boolean(CMD[1]);
                    const addr = CMD[2];

                    if(this.cmp_flag === flag)
                    {
                        this.state.pc = Number(this.labels.get(addr));
                    }

                    break;
                }

                case INS.OPT:
                {
                    const addr = CMD[2];
                    const text = this.bss[this.#GetSafeNumber(CMD[1])];

                    const btn = document.createElement("div");
                    btn.tabIndex = 0;
                    btn.setAttribute("role", "button");
                    btn.className = "control";

                    const label = document.createElement("span");
                    label.textContent = text;
                    btn.appendChild(label);

                    btn.addEventListener("click", () => this.onClickOption(addr));
                    btn.addEventListener("keydown", (e) => {
                        if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            this.onClickOption(addr);
                        }
                    });

                    this.htmlRefs.controls.appendChild(btn);
                    break;
                }

                case INS.INP:
                {
                    const target = CMD[1];
                    this.state.jstack.push(this.state.pc + 1);

                    this.htmlRefs.controls.replaceChildren();

                    const wrapper = document.createElement("div");
                    wrapper.className = "control-input";

                    const input = document.createElement("input");
                    input.id = "user-input";
                    input.type = "text";
                    input.className = "control";
                    input.placeholder = "Digite aqui...";

                    const button = document.createElement("button");
                    button.type = "button";
                    button.className = "user-input-btn";
                    button.textContent = "OK";

                    const submit = () => {
                        const value = input.value.trim();
                        this.onSubmitInput(value);
                    };

                    button.addEventListener("click", submit);
                    input.addEventListener("keydown", (e) => {
                        if (e.key === "Enter") {
                            e.preventDefault();
                            submit();
                        }
                    });

                    wrapper.append(input, button);
                    this.htmlRefs.controls.appendChild(wrapper);

                    this.htmlRefs.display.classList.add("ask-active-display");
                    this.htmlRefs.controls.classList.add("ask-active-control");
                    
                    this.state.jstack.push(this.state.pc);
                    
                    setTimeout(() => { input.focus(); }, 100)

                    return;
                }

                case INS.RET:
                {
                    const size = this.state.jstack.length;
                    if(size > 0) this.state.pc = this.state.jstack.pop();
                    break;
                }

                case INS.PUSH:
                {
                    this.state.dstack.push(CMD[1]);
                    break;
                }

                case INS.LOAD:
                {
                    const data = this.state.memory.get(CMD[1]);
                    if(data)  this.state.dstack.push(data);
                    break;
                }

                case INS.CALL:
                {
                    this.state.jstack.push(this.state.pc + 1);
                    this.state.pc = this.labels.get(CMD[1]);
                    break;
                }

                // # Para a execução para esperar o input do jogador.
                case INS.ASK: 
                { 
                    this.state.jstack.push(this.state.pc);
                    this.htmlRefs.display.classList.toggle("ask-active-display");
                    this.htmlRefs.controls.classList.toggle("ask-active-control");
                    return;
                }

                case INS.EFDK:
                {
                    const data = JSON.stringify(this.state);
                    localStorage.setItem(this.#saveKey(), data);
                    break;
                }

                case INS.LFDK:
                {
                    const data = localStorage.getItem(this.#saveKey());
                    
                    if(!data) throw new Error("Nenhum save localizado!");
                    this.state = JSON.parse(data);
                    break;
                }

                case INS.HFDK:
                {
                    const tmp = localStorage.getItem(this.#saveKey());
                    this.cmp_flag = (tmp !== null);
                    break;
                }

                case INS.DFDK:
                {
                    localStorage.removeItem(this.#saveKey());
                    break;
                }

                case INS.HALT: 
                {
                    this.htmlRefs.display.textContent = "Fim da história. Retorne ao menu principal para escolher outra aventura.";
                    this.htmlRefs.display.style.textAlign = "center";
                    this.htmlRefs.display.classList.add("ask-active-display");
                    this.htmlRefs.dockCloseGame.classList.add("ask-active-control");
                    this.htmlRefs.dockCloseGame.style.display = "flex";
                    running = false;
                    return;
                }

                default:
                    throw new Error(`Comando não existe: ${CMD[0]}`);
            }
        }
    }

    #fetchDecode()
    {
        const RAW_CMD = this.instructions[this.state.pc]?.trim();

        if(!RAW_CMD || RAW_CMD.length <= 0 || RAW_CMD[0] === '#') return null; 

        let in_str_building = false;
        let quote_char = null;
        let buffer = "";
        const ret_buffer = [];

        for (let i = 0; i < RAW_CMD.length; i++)
        {
            const letter = RAW_CMD[i];

            // Escapes dentro de strings (\", \', \\, \n, \t)
            if (in_str_building && letter === "\\" && i + 1 < RAW_CMD.length)
            {
                const next = RAW_CMD[i + 1];
                if (next === "n") buffer += "\n";
                else if (next === "t") buffer += "\t";
                else buffer += next; // \", \', \\
                i++; // consome o caractere escapado
                continue;
            }

            // Abre / fecha string respeitando qual aspa abriu
            if (letter === '"' || letter === "'")
            {
                if (!in_str_building)
                {
                    in_str_building = true;
                    quote_char = letter;
                }
                else if (quote_char === letter)
                {
                    in_str_building = false;
                    quote_char = null;
                    ret_buffer.push(buffer); // preserva até string vazia ""
                    buffer = "";
                }
                else
                {
                    buffer += letter; // aspa diferente dentro de string (ex.: "it's")
                }
                continue;
            }

            // Separador fora de string (ignora espaços repetidos)
            if (!in_str_building && /\s/.test(letter))
            {
                if (buffer.length > 0)
                {
                    ret_buffer.push(buffer);
                    buffer = "";
                }
                continue;
            }

            buffer += letter;
        }

        if (buffer.length > 0)
        {
            ret_buffer.push(buffer);
        }

        // Normaliza apenas o opcode; mantém argumentos e textos intactos
        if (ret_buffer.length > 0)
        {
            ret_buffer[0] = ret_buffer[0].toLowerCase();
        }

        return ret_buffer;
    }

    async #display(content, { signal } = {}) 
    {
        const el = this.htmlRefs.display;

        // Cancela qualquer typewriter anterior
        this.#typewriterController?.abort();
        const controller = new AbortController();
        this.#typewriterController = controller;
        const activeSignal = signal ?? controller.signal;

        const text = String(content ?? "");
        for (let i = 0; i < text.length; i++) 
        {
            if (activeSignal.aborted) return;

            const ch = text[i];
            el.textContent += ch;

            if (i % 2 == 0)
            {
                this.#playTypeSound(ch);
            }

            const speed = globalSettings.getSpeedTyping();
            // Pausa natural em pontuação (opcional, ótimo para suspense)
            const delay = /[.!?]/.test(ch) ? speed * 6 : /[,;:]/.test(ch) ? speed * 3 : speed;

            await new Promise((resolve) => {
                const id = setTimeout(resolve, delay);
                activeSignal.addEventListener("abort", () => {
                    clearTimeout(id);
                    resolve();
                }, { once: true });
            });
        }
    }

    async #loadKeySounds()
    {
        const audio = globalSettings?.audio;
        if (!audio?.audioCtx) return;

        const keys = [
            { key: "type_a", url: "./assets/audio/TypeWritter.wav" },
            { key: "type_b", url: "./assets/audio/TypeWritter_2.wav" }
        ];

        await Promise.all(
            keys.map(async ({ key, url }) => {
                const res = await fetch(url);
                const arr = await res.arrayBuffer();
                const buffer = await audio.audioCtx.decodeAudioData(arr);
                audio.setBuffer(key, buffer);
            })
        );

        this.#typeKeys = keys.map((k) => k.key);
        this.#typeTickIndex = 0;
    }

    #playTypeSound(char)
    {
        const audio = globalSettings?.audio;
        if (!audio?.audioCtx || !this.#typeKeys?.length) return;

        if (audio.audioCtx.state === "suspended")
        {
            audio.audioCtx.resume().catch(() => {});
        }

        const idx = this.#typeTickIndex++;
        const key = this.#typeKeys[idx % this.#typeKeys.length];
        const isEven = idx % 2 === 0;
        const playbackRate = isEven ? 0.92 + Math.random() * 0.16 : 1.0;

        const gainScale = /[.!?]/.test(char) ? 0.65 : 1.0;
        audio.playOneShot("sfx", key, { playbackRate, gainScale });
    }
}