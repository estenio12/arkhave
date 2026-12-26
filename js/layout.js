/**
 * Copyright (c) 2026 Arkhave. Todos os direitos reservados.
 *
 * Este arquivo e seu conteúdo são propriedade exclusiva do projeto Arkhave.
 * É proibida a reprodução, distribuição, modificação ou uso comercial sem
 * autorização prévia por escrito.
 *
 * @file js/layout.js
 * @project Arkhave
 * @author: Estenio Garcia
 */

function LayoutMenuWriter()
{
    const menu = `
        <div class="nav-bar">
            <div class="brand">
                <div class="logo"></div>
                <div class="site-name" onclick="onClickGotoIndex()"></div>
            </div>

            <div class="menu">
                <a href="news.html"><span>Notícias</span></a>
                <a href="about.html"><span>Sobre</span></a>
                <div class="btn-settings" onclick="globalSettings.openSettingsWindow()">
                    <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" fill="currentColor" class="bi bi-list" viewBox="0 0 16 16">
                        <path fill-rule="evenodd" d="M2.5 12a.5.5 0 0 1 .5-.5h10a.5.5 0 0 1 0 1H3a.5.5 0 0 1-.5-.5m0-4a.5.5 0 0 1 .5-.5h10a.5.5 0 0 1 0 1H3a.5.5 0 0 1-.5-.5m0-4a.5.5 0 0 1 .5-.5h10a.5.5 0 0 1 0 1H3a.5.5 0 0 1-.5-.5"/>
                    </svg>
                </div>
            </div>
        </div>
    `;

    const settings = `
        <div id="settings-container" class="modal-container settings-container">

            <div class="settings-window window-ark">
                <div class="title-ark title">Configurações</div>
                <div class="content">

                    <div class="row">
                        <div class="label">Volume Música de Fundo</div>
                        <div class="value"><input id="vol-bgm" type="range" min="0" max="1" step="0.05" value="0.5"></div>
                        <div id="vol-bmg-percent" class="vol-percent">50</div>
                    </div>
                    
                    <div class="row">
                        <div class="label">Volume UI</div>
                        <div class="value"><input id="vol-ui" type="range" min="0" max="1" step="0.05" value="0.5"></div>
                        <div id="vol-ui-percent" class="vol-percent">50</div>
                    </div>

                    <div class="row">
                        <div class="label">Volume Efeitos</div>
                        <div class="value"><input id="vol-sfx" type="range" min="0" max="1" step="0.05" value="0.5"></div>
                        <div id="vol-sfx-percent" class="vol-percent">50</div>
                    </div>

                    <hr>

                    <div class="row">
                        <div class="label">Velocidade de Digitação</div>
                        <div class="value"><input id="vel-typing" type="number" class="input-ark"></div>
                    </div>

                    <div class="control">
                        <button class="btn-ark btn-close" onclick="globalSettings.closeSettingsWindow()">Fechar</button>
                    </div>
                </div>
            </div>

        </div>

        <script>globalSettings.loadReferences();</script>
    `;
    document.writeln(`${settings} ${menu}`);
}

function onClickGotoIndex()
{
    location.href = "index.html";
}

function onClickGotoPageLoadFail()
{
    location.href = "gamefailload.html";
}

