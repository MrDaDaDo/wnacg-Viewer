// ==UserScript==
// @name        wnacg-Viewer
// @description wnacg-Viewer 功能：1. 書架管理—快速加入/移除書架；2. 幻燈片模式—自動切換，優化圖片載入；3. 專輯鏈接自動更新—連結至下拉閱讀；4. 關鍵字搜尋—輕鬆查找相關作品。
// @version     2.8.2
// @author      MrDaDaDo
// @match       https://wnacg.com/*
// @match       https://www.wnacg.com/*
// @run-at      document-end
// @require     https://code.jquery.com/jquery-3.3.1.min.js
// @namespace   https://github.com/MrDaDaDo/wnacg-Viewer
// @license     GPL-3.0-or-later
// @downloadURL https://github.com/MrDaDaDo/wnacg-Viewer/raw/main/wnacg-Viewer.user.js
// @updateURL   https://github.com/MrDaDaDo/wnacg-Viewer/raw/main/wnacg-Viewer.user.js
// @resource     MY_CSS https://www.wnacg.com/themes/weitu/images/style.css
// @grant        GM_getResourceText
// @grant        GM_addStyle
// ==/UserScript==

(() => {
    const $ = window.jQuery;

    try {
        const cssContent = GM_getResourceText("MY_CSS");
        if (cssContent) GM_addStyle(cssContent);
    } catch (e) { }

    // 改版後書架資訊直接由閱讀頁提供：window.mReader.cfg（fav/logged/saveFavUrl/favDelUrl）與 #rb-favpop .rb-item[data-favcid]
    // 必須在 viewSlide 清空 body 之前讀取
    const readFavInfo = () => {
        const cfgText = $('script').toArray().map(el => el.textContent).find(t => t.indexOf('mReader.cfg') >= 0) || '';
        const num = key => { const m = cfgText.match(new RegExp(`\\b${key}\\s*:\\s*(\\d+)`)); return m ? +m[1] : 0; };
        const str = key => { const m = cfgText.match(new RegExp(`\\b${key}\\s*:\\s*'([^']*)'`)); return m ? m[1] : ''; };
        const shelves = $('#rb-favpop .rb-item[data-favcid]').toArray().map(el => ({
            id: String($(el).data('favcid')),
            name: $(el).text().replace(/\s+/g, ' ').trim(),
            cur: $(el).hasClass('cur'),
        }));
        return {
            found: cfgText.length > 0,
            fav: num('fav') === 1,
            logged: num('logged') === 1,
            loginUrl: str('loginUrl') || '/users-login.html',
            saveFavUrl: str('saveFavUrl'),
            favDelUrl: str('favDelUrl'),
            favDelOk: str('favDelOk') || '刪除收藏成功',
            shelves,
        };
    };

    const stripHtml = html => {
        try { return (new DOMParser().parseFromString(String(html || ''), 'text/html').body.textContent || '').replace(/\s+/g, ' ').trim(); } catch (e) { return ''; }
    };

    const favBtnStyle = {
        'display': 'inline-block',
        'cursor': 'pointer',
        'margin': '4px 6px',
        'padding': '6px 14px',
        'border': '1px solid #4A90E2',
        'border-radius': '4px',
        'color': '#4A90E2',
        'background': '#fff',
        'font-size': '14px',
        'text-decoration': 'none',
        'user-select': 'none',
    };

    const applyFavBtnStyle = $btn => {
        $btn.css(favBtnStyle);
        $btn.hover(
            function () { if (!$(this).hasClass('cur')) $(this).css('background', '#eaf3fc'); },
            function () { if (!$(this).hasClass('cur')) $(this).css('background', '#fff'); },
        );
    };

    const markFavBtnCur = $btn => {
        $btn.addClass('cur').css({ 'background': '#4A90E2', 'color': '#fff' });
    };

    const unmarkFavBtnCur = $btn => {
        $btn.removeClass('cur').css({ 'background': '#fff', 'color': '#4A90E2' });
    };

    const initAddToFavBtn = ($parent, info) => {
        const tip = text => $('<span style="color:#999;font-size:13px;"></span>').text(text);
        if (!info.found) {
            $parent.append(tip('（書架資訊解析失敗，網站可能又改版了）'));
            return;
        }
        if (!info.logged) {
            $parent.append(tip('（書架功能需')).append($('<a style="color:#4A90E2;font-size:13px;">登入</a>').attr('href', info.loginUrl)).append(tip('）'));
            return;
        }
        if (info.shelves.length === 0) {
            $parent.append(tip('（還沒有書架，')).append($('<a href="/users-favclass.html" target="_blank" style="color:#4A90E2;font-size:13px;">去建立書架</a>')).append(tip('）'));
            return;
        }

        let isFav = info.fav;
        let busy = false;
        const $btns = {};
        const $delBtn = $('<a>移出書架</a>');

        const render = curId => {
            Object.entries($btns).forEach(([id, $b]) => (isFav && id === curId ? markFavBtnCur($b) : unmarkFavBtnCur($b)));
            $delBtn.toggle(isFav);
        };

        const addToFav = favId => {
            if (busy) return;
            busy = true;
            $.post(info.saveFavUrl, { favc_id: favId }, null, 'text')
                .done(res => {
                    let json = null;
                    try { json = JSON.parse(res); } catch (e) { }
                    if (json && json.ret) {
                        isFav = true;
                        render(favId);
                        alert('加入書架成功');
                    } else {
                        alert(stripHtml(json ? json.html : res) || '加入書架失敗');
                    }
                })
                .fail(() => alert('加入書架失敗（網路錯誤）'))
                .always(() => { busy = false; });
        };

        const deleteFav = () => {
            if (busy || !confirm('確定要移出書架？')) return;
            busy = true;
            $.get(info.favDelUrl, null, null, 'text')
                .done(res => {
                    if (String(res).indexOf(info.favDelOk) >= 0) {
                        isFav = false;
                        render(null);
                        alert('移出書架成功');
                    } else {
                        alert(stripHtml(res) || '移出書架失敗');
                    }
                })
                .fail(() => alert('移出書架失敗（網路錯誤）'))
                .always(() => { busy = false; });
        };

        info.shelves.forEach(({ id, name }) => {
            const $btn = $('<a></a>').text(name || `書架 ${id}`);
            applyFavBtnStyle($btn);
            $btn.on('click', () => addToFav(id));
            $btns[id] = $btn;
            $parent.append($btn);
        });
        applyFavBtnStyle($delBtn);
        $delBtn.css({ 'border-color': '#E24A4A', 'color': '#E24A4A' });
        $delBtn.on('click', deleteFav);
        $parent.append($delBtn);

        const cur = info.shelves.find(s => s.cur);
        render(cur ? cur.id : null);
    };

    const genImageDivHtml = (imageSrc, index, total) => `
        <div style="text-align:center;color:#999;padding-bottom:10px;font-size:13px;">
            <img src="${imageSrc}" width="960px" style="display: inline"><br>
            <span>${index}/${total}</span>
        </div>
    `;

    const viewSlide = (imageSrcList, favInfo) => {
        GM_addStyle(`
            html, body {
                overflow: auto !important;
                overflow-y: auto !important;
                height: auto !important;
                width: auto !important;
                min-height: 100vh !important;
                margin: 0 !important;
                padding: 0 !important;
            }
        `);
        $('body').removeAttr('class').removeAttr('style');
        const $parent = $('<div id="v-container" style="background:#fff;color:#333;min-height:100vh;padding:20px 0;"></div>');
        $('body').empty().append($parent);
        const $favLabel = $('<div id="wnacg-viewer-fav" style="display:block;text-align:center;margin:0 auto 20px;padding:10px;"></div>');
        $parent.append($favLabel);
        initAddToFavBtn($favLabel, favInfo);
        const $imgDiv = $('<div id="wnacg-viewer-img-list"></div>');
        $parent.append($imgDiv);
        const title = document.title.replace(' - 列表 - 紳士漫畫-專註分享漢化本子|邪惡漫畫', '');
        const $titleDiv = $('<div id="wnacg-viewer-title" style="text-align:center;color:#999;padding-bottom:10px;font-size:26px;"></div>');
        const regex = /\[([^\[\]]+?)\]/g;
        let lastIndex = 0;
        let match;
        while ((match = regex.exec(title)) !== null) {
            if (match.index > lastIndex) {
                $titleDiv.append(title.slice(lastIndex, match.index));
            }
            const searchKeyword = match[1];
            const $link = $(`<a href="https://www.wnacg.com/search/?q=${searchKeyword}&f=_all&s=create_time_DESC&syn=yes" target="_blank" style="color: #4A90E2;">${searchKeyword}</a>`);
            $titleDiv.append('[').append($link).append(']');
            lastIndex = regex.lastIndex;
        }
        if (lastIndex < title.length) {
            $titleDiv.append(title.slice(lastIndex));
        }
        $imgDiv.append($titleDiv);

        const batchSize = 10;
        let currentBatch = 0;
        const loadNextBatch = () => {
            const startIndex = currentBatch * batchSize;
            const endIndex = Math.min(startIndex + batchSize, imageSrcList.length);
            for (let i = startIndex; i < endIndex; i++) {
                $imgDiv.append(genImageDivHtml(imageSrcList[i], i + 1, imageSrcList.length));
            }
            currentBatch++;
            if (startIndex < imageSrcList.length) {
                setTimeout(loadNextBatch, 2000);
            }
        };
        loadNextBatch();
    };

    // 網站改版後 page_url 只給前幾張，其餘放在 p_enc，以網域為金鑰做 xorshift 加密（同網站 reader.m.mini.js 的 _amDecodePath）
    const fnv32 = s => {
        let h = 2166136261 >>> 0;
        for (let i = 0; i < s.length; i++) {
            h ^= s.charCodeAt(i);
            h = Math.imul(h, 16777619) >>> 0;
        }
        return h >>> 0;
    };

    const decodePath = (b64, k1, idx) => {
        const bin = atob(String(b64 || ''));
        const bytes = new Uint8Array(bin.length);
        let x = (k1 ^ (Math.imul(idx | 0, 2654435761) >>> 0)) >>> 0;
        if (x === 0) x = 0x9E3779B9;
        for (let j = 0; j < bin.length; j++) {
            x = (x ^ ((x << 13) >>> 0)) >>> 0;
            x = (x ^ (x >>> 17)) >>> 0;
            x = (x ^ ((x << 5) >>> 0)) >>> 0;
            bytes[j] = (bin.charCodeAt(j) ^ (x & 255)) & 255;
        }
        return new TextDecoder('utf-8').decode(bytes);
    };

    const normProto = u => String(u || '').replace(/^http:\/\//i, 'https://').replace(/^\/\//, 'https://');

    const parseImageSrcList = data => {
        const list = (Array.isArray(data.page_url) ? data.page_url : []).map(normProto);
        if (data.h_sig && Array.isArray(data.p_enc) && data.p_enc.length > 0) {
            const host = location.hostname.toLowerCase().replace(/^www\./, '');
            const k1 = fnv32(`${host}|rM9#kL2$vP7!qX4`);
            const sig = fnv32(`${host}|wN5@cG8^tB3&zH6`).toString(16).padStart(8, '0');
            if (sig !== String(data.h_sig)) console.warn('[wnacg-Viewer] h_sig 不符，解密結果可能錯誤');
            const hMap = Array.isArray(data.h_map) ? data.h_map : [];
            const baseLen = list.length;
            data.p_enc.forEach((pair, j) => {
                const [hIdx, b64] = Array.isArray(pair) ? pair : [0, ''];
                try {
                    list.push(normProto(String(hMap[hIdx | 0] || '') + decodePath(b64, k1, baseLen + j)));
                } catch (e) {
                    console.warn('[wnacg-Viewer] 解密失敗', j, e);
                }
            });
        }
        return list.filter(Boolean);
    };

    const goSlide = () => {
        const favInfo = readFavInfo();
        const photosItemScriptUrl = location.href.replace('photos-slide-aid', 'photos-item-aid');
        $.get(photosItemScriptUrl, scriptText => {
            const dataMatch = scriptText.match(/initData\((\{[\s\S]*?\})\)\s*;/);
            if (!dataMatch) {
                console.warn('[wnacg-Viewer] 找不到 initData，網站可能又改版了');
                return;
            }
            viewSlide(parseImageSrcList(JSON.parse(dataMatch[1])), favInfo);
        }, 'text');
    };

    const goAlbums = () => {
        $('.pic_box a').each((index, element) => {
            const $linkElement = $(element);
            const href = $linkElement.attr('href');
            $linkElement.attr('href', href.replace('index', 'slide'));
        });
    };

    const url = window.location.href;
    console.log(url);
    if (url === 'https://www.wnacg.com/' || url.startsWith('https://www.wnacg.com/albums') || url.startsWith('https://www.wnacg.com/search')) {
        goAlbums();
    } else if (url.startsWith('https://www.wnacg.com/photos-slide-aid')) {
        goSlide();
    }
})();
