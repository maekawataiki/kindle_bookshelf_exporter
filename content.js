'use strict';

(function(){
    console.log('Content script loaded, URL:', window.location.href);
    async function collect(update) {
        const batchSize = 100;
        const csrfToken = window.wrappedJSObject ? window.wrappedJSObject.csrfToken : window.csrfToken;
        let startIndex = 0;
        let numberOfItems = Number.MAX_SAFE_INTEGER;
        let items = [];
    
        while (items.length < numberOfItems) {
            const post = JSON.stringify({
                "contentType": "Ebook",
                "contentCategoryReference": "booksAll",
                "itemStatusList": [
                    "Active"
                ],
                "originTypes": [
                    "Purchase",
                    "Pottermore"
                ],
                "showSharedContent": true,
                "fetchCriteria": {
                    "sortOrder": "DESCENDING",
                    "sortIndex": "DATE",
                    "startIndex": startIndex,
                    "batchSize": batchSize,
                    "totalContentCount": -1
                },
                "surfaceType": "Desktop"
            });
    
            const response = await fetch("https://www.amazon.co.jp/hz/mycd/digital-console/ajax", {
                "headers": {
                    "Content-Type": "application/x-www-form-urlencoded",
                    "Sec-Fetch-Dest": "empty",
                    "Sec-Fetch-Mode": "cors",
                    "Sec-Fetch-Site": "same-origin"
                },
                "body": new URLSearchParams({ "activity": "GetContentOwnershipData", "activityInput": post, "csrfToken": csrfToken }),
                "method": "POST",
                "credentials": "include"
            });
            const json = await response.json();
            if (json.hasOwnProperty("success") && !json["success"]) {
                throw json["error"];
            }
    
            const data = json["GetContentOwnershipData"];
            numberOfItems = data["numberOfItems"];
            startIndex += batchSize;
    
            items.push(...data["items"]);
    
            update(items.length, numberOfItems)
        }
    
        return items;
    };

    async function collectKU(update) {
        let items = [];
        let previousCount = 0;
        let noNewItemsCount = 0;

        // 最初に現在のページの書籍を取得
        function extractCurrentItems() {
            const bookItems = document.querySelectorAll('.item');
            const currentItems = [];
            
            for (const item of bookItems) {
                const titleElement = item.querySelector('.a-size-base-plus');
                const authorElement = item.querySelector('.a-column .a-size-base');
                const linkElement = item.querySelector('a[href*="/gp/product/"]');
                
                // 利用開始日は右側のカラムから取得
                const dateElement = item.querySelector('.desktopThirdColumn .a-size-base');
                
                if (titleElement && linkElement) {
                    const asin = linkElement.href.match(/\/([A-Z0-9]{10})\//)?.[1];
                    const title = titleElement.textContent.trim();
                    const authors = authorElement ? authorElement.textContent.trim().split(',').map(a => a.trim()) : [];
                    const dateText = dateElement ? dateElement.textContent.trim() : '';
                    const loanStartDate = /\d{4}\s*[年\/]/.test(dateText) ? toISODate(dateText) : '';
                    
                    // 利用状況を確認
                    const statusElement = item.querySelector('.a-color-state');
                    const isExpired = statusElement && statusElement.textContent.includes('利用終了済み');
                    
                    currentItems.push({
                        title,
                        authors,
                        loanStartDate,
                        loanEndDate: isExpired ? '' : '',
                        status: isExpired ? '利用終了済み' : '利用中',
                        asin
                    });
                }
            }
            return currentItems;
        }

        // 無限スクロールで全てのアイテムを読み込み
        while (noNewItemsCount < 3) {
            // 現在のアイテムを取得
            const currentItems = extractCurrentItems();
            
            // 新しいアイテムのみを追加
            for (const item of currentItems) {
                if (!items.some(existing => existing.asin === item.asin)) {
                    items.push(item);
                }
            }
            
            update(items.length, items.length);
            
            // 新しいアイテムが追加されたかチェック
            if (items.length === previousCount) {
                noNewItemsCount++;
            } else {
                noNewItemsCount = 0;
            }
            previousCount = items.length;
            
            // ページの最下部までスクロール
            window.scrollTo(0, document.body.scrollHeight);
            
            // 新しいコンテンツの読み込みを待つ
            await new Promise(resolve => setTimeout(resolve, 2000));
        }

        return items;
    };
    
    function downloadBooklog(items) {
        const formatDate = function(time) {
            const pad = (n) => n.toString().padStart(2, "0");
            const d = new Date(time);
            return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
        }

        writeBooklog({
            entries: items.map(item => ({
                asin: item["asin"],
                read: item["readStatus"] == "READ",
                registered: formatDate(item["acquiredTime"]),
            })),
            filename: "kindle.csv",
        });
    };

    // Kindle Unlimited は利用開始日を登録日時にし、利用終了済みを「読み終わった」、利用中を「積読」にする。
    function downloadKUBooklog(items) {
        writeBooklog({
            entries: items.map(item => ({
                asin: item.asin,
                read: item.status === "利用終了済み",
                registered: item.loanStartDate ? `${item.loanStartDate} 00:00:00` : "",
            })),
            filename: "kindle_unlimited_booklog.csv",
        });
    };

    function writeBooklog({ entries, filename }) {
        // Shift-JIS 表現
        const textEncoder = new TextEncoder();
        const doubleQuote = textEncoder.encode('"');
        const comma = textEncoder.encode(",");
        const lineBreak = textEncoder.encode("\r\n");
        const one = textEncoder.encode("1");
        const 読み終わった = Uint8Array.of(0x93, 0xc7, 0x82, 0xdd, 0x8f, 0x49, 0x82, 0xed, 0x82, 0xc1, 0x82, 0xbd);
        const 積読 = Uint8Array.of(0x90, 0xcf, 0x93, 0xc7);

        // Shift-JIS形式
        // ----
        // サービスID, アイテムID, 13桁ISBN, カテゴリ, 評価, 読書状況, レビュー, タグ, 読書メモ(非公開), 登録日時, 読了日
        // "1","B00005S8LI","","-","4","読み終わった","","ジブリ","","2012-03-06 17:40:08","2012-03-06 17:41:39"
        const rows =
            entries.map(entry => {
                const row = [
                    one,
                    textEncoder.encode(entry.asin ?? ""),
                    "",
                    "",
                    "",
                    entry.read ? 読み終わった : 積読,
                    "",
                    "",
                    "",
                    textEncoder.encode(entry.registered),
                    "",
                ];
    
                const length = row.map(c => c.length + doubleQuote.length * 2 + comma.length).reduce((sum, r) => sum + r, 0) + lineBreak.length;
                const a = new Uint8Array(length);
                let offset = 0;
                for (const column of row) {
                    a.set(doubleQuote, offset);
                    offset += doubleQuote.length;

                    a.set(column, offset);
                    offset += column.length;

                    a.set(doubleQuote, offset);
                    offset += doubleQuote.length;

                    a.set(comma, offset)
                    offset += comma.length;
                }
                a.set(lineBreak, offset);

                return a;
            });
    
        const blob = new Blob([...rows], { type: "text/csv", endings: "transparent" });
        const link = document.createElement('a');
        link.download = filename;
        link.href = URL.createObjectURL(blob);
        link.click();
        URL.revokeObjectURL(link.href);
    };
    
    // 日付を YYYY-MM-DD に揃える。epoch ミリ秒、「2026年12月1日」、「2026/12/01」を受け付ける。
    function toISODate(value) {
        if (value === undefined || value === null || value === "") {
            return "";
        }
        const pad = (n) => n.toString().padStart(2, "0");
        if (typeof value === "number") {
            const d = new Date(value);
            return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
        }
        const m = String(value).match(/(\d{4})\s*[年\/\-.]\s*(\d{1,2})\s*[月\/\-.]\s*(\d{1,2})/);
        return m ? `${m[1]}-${pad(m[2])}-${pad(m[3])}` : String(value);
    }

    function downloadCSV(items) {
        const rows =
            items.map(item => {
                const row = [
                    item["title"],
                    item["authors"],
                    toISODate(item["acquiredTime"] ?? item["acquiredDate"]),
                    item["readStatus"],
                    item["asin"],
                ];
    
                return row
                    .map(v => v ?? "")
                    .map(v => '"' + v.replaceAll('"', '""') + '"')
            });
        rows.unshift(['"title"', '"authors"', '"date"', '"status"', '"asin"']);
    
        const bom  = new Uint8Array([0xEF, 0xBB, 0xBF]);
        const csv = rows.map(r => r.join(",")).join("\n");
        const blob = new Blob([bom, csv], { type: "text/csv", endings: "native" });
        const link = document.createElement('a');
        link.download = "kindle.csv";
        link.href = URL.createObjectURL(blob);
        link.click();
        URL.revokeObjectURL(link.href);
    };
    
    function downloadJSON(items) {
        const rows =
            items.map(item => ({
                "title": item["title"],
                "authors": item["authors"],
                "acquiredTime": item["acquiredTime"],
                "readStatus": item["readStatus"],
                "asin": item["asin"],
                "productImage": item["productImage"]
            }));
    
        const blob = new Blob([JSON.stringify(rows)], { type: "text/javascript", endings: "native" });
        const link = document.createElement('a');
        link.download = 'kindle.json';
        link.href = URL.createObjectURL(blob);
        link.click();
        URL.revokeObjectURL(link.href);
    };

    function downloadKUCSV(items) {
        const rows = items.map(item => {
            const row = [
                item.title || "",
                (item.authors || []).join(", "),
                item.loanStartDate || "",
                item.status || "",
                item.asin || ""
            ];
            return row.map(v => '"' + v.replaceAll('"', '""') + '"');
        });
        rows.unshift(['"title"', '"authors"', '"loanStartDate"', '"status"', '"asin"']);

        const bom = new Uint8Array([0xEF, 0xBB, 0xBF]);
        const csv = rows.map(r => r.join(",")).join("\n");
        const blob = new Blob([bom, csv], { type: "text/csv", endings: "native" });
        const link = document.createElement('a');
        link.download = "kindle_unlimited.csv";
        link.href = URL.createObjectURL(blob);
        link.click();
        URL.revokeObjectURL(link.href);
    };

    function downloadKUJSON(items) {
        const rows = items.map(item => ({
            title: item.title,
            authors: item.authors,
            loanStartDate: item.loanStartDate,
            status: item.status,
            asin: item.asin
        }));

        const blob = new Blob([JSON.stringify(rows)], { type: "text/javascript", endings: "native" });
        const link = document.createElement('a');
        link.download = 'kindle_unlimited.json';
        link.href = URL.createObjectURL(blob);
        link.click();
        URL.revokeObjectURL(link.href);
    };

    var styles = `
::backdrop {
    background-color: white;
    opacity: 0.9;
}

#bookshelf_exporter {
    padding: 30px;
    border: 3px solid #444;
    border-radius: 10px;
    box-shadow: 0px 5px 15px 0px rgba(0, 0, 0, 0.5);
}

#bookshelf_exporter h1 {
    font-size: 28px;
    margin-bottom: 1em;
}

#bookshelf_exporter .buttons {
    display: flex;
    justify-content: center;
}

#bookshelf_exporter .buttons > button {
    display: flex;
    border-radius: 3px;
    min-height: 1.8rem;
    border-color: rgb(173, 177, 184) rgb(162, 166, 172) rgb(141, 144, 150);
    border-style: solid;
    border-width: 1px;
    cursor: pointer;
    background: rgba(0, 0, 0, 0) linear-gradient(rgb(247, 248, 250), rgb(231, 233, 236)) repeat scroll 0% 0%;
    outline: currentcolor none medium;
    justify-content: center;
    width: 10rem;
}

#bookshelf_exporter .progress {
    width: 100%;
}
#bookshelf_exporter .progress-text {
    text-align: center;
}
    `;

    var styleSheet = document.createElement("style");
    styleSheet.textContent = styles;
    
    const dialog = document.createElement("dialog");
    dialog.id = "bookshelf_exporter"
    const isKUPage = window.location.href.includes('/gp/kindle/ku/ku_central');
    
    dialog.insertAdjacentHTML('beforeend', `
    <div>
        <h1>${isKUPage ? 'Kindle Unlimited 本の一覧をダウンロード' : 'Kindle 本の一覧をダウンロード'}</h1>
        ${!isKUPage ? `
        <div class="buttons" style="display: flex; justify-content: center;">
            <button class="action_button booklog-download">ブクログ形式で<br>ダウンロード</button>
            <div style="padding-right: 0.8rem;"></div>
            <button class="action_button csv-download">CSV 形式で<br>ダウンロード</button>
            <div style="padding-right: 0.8rem;"></div>
            <button class="action_button json-download">JSON 形式で<br>ダウンロード</button>
        </div>` : ''}
        ${isKUPage ? `
        <div class="buttons" style="display: flex; justify-content: center;">
            <button class="action_button ku-booklog-download">ブクログ形式で<br>ダウンロード</button>
            <div style="padding-right: 0.8rem;"></div>
            <button class="action_button ku-csv-download">CSV 形式で<br>ダウンロード</button>
            <div style="padding-right: 0.8rem;"></div>
            <button class="action_button ku-json-download">JSON 形式で<br>ダウンロード</button>
        </div>` : ''}
        <div class="status" style="display: none;">
            <progress class="progress"></progress>
            <p class="progress-text">処理中 (<span class="progress-value">---</span> / <span class="progress-max">---</span>)</p>
        </div>
    </div>`);
    
    async function run(download) {
        const buttons = dialog.getElementsByClassName("buttons")[0];
        buttons.style.display = "none";
        const status = dialog.getElementsByClassName("status")[0];
        status.style.display = "block";
    
        const progress = status.getElementsByClassName("progress")[0];
        const progressValue = status.getElementsByClassName("progress-value")[0];
        const progressMax = status.getElementsByClassName("progress-max")[0];
        const update = function (value, max) {
            progress.value = value;
            progressValue.innerText = value;
            progress.max = max;
            progressMax.innerText = max;
        }
    
        const items = await collect(update);
        download(items);
    
        const progressText = status.getElementsByClassName("progress-text")[0];
        progressText.innerText = "完了";
    }

    async function runKU(download) {
        const buttons = dialog.getElementsByClassName("buttons");
        for (let i = 0; i < buttons.length; i++) {
            buttons[i].style.display = "none";
        }
        const status = dialog.getElementsByClassName("status")[0];
        status.style.display = "block";

        const progress = status.getElementsByClassName("progress")[0];
        const progressValue = status.getElementsByClassName("progress-value")[0];
        const progressMax = status.getElementsByClassName("progress-max")[0];
        const update = function (value, max) {
            progress.value = value;
            progressValue.innerText = value;
            progress.max = max;
            progressMax.innerText = max;
        }

        const items = await collectKU(update);
        download(items);

        const progressText = status.getElementsByClassName("progress-text")[0];
        progressText.innerText = "完了";
    }
    
    if (!isKUPage) {
        dialog.getElementsByClassName("booklog-download")[0].addEventListener("click", async function (event) {
            await run(downloadBooklog);
        });
        
        dialog.getElementsByClassName("csv-download")[0].addEventListener("click", async function (event) {
            await run(downloadCSV);
        });
        
        dialog.getElementsByClassName("json-download")[0].addEventListener("click", async function (event) {
            await run(downloadJSON);
        });
    }

    if (isKUPage) {
        dialog.getElementsByClassName("ku-booklog-download")[0].addEventListener("click", async function (event) {
            await runKU(downloadKUBooklog);
        });

        dialog.getElementsByClassName("ku-csv-download")[0].addEventListener("click", async function (event) {
            await runKU(downloadKUCSV);
        });

        dialog.getElementsByClassName("ku-json-download")[0].addEventListener("click", async function (event) {
            await runKU(downloadKUJSON);
        });
    }

    dialog.addEventListener("cancel", (event) => {
        event.preventDefault();
    });    

    window.scrollTo(0, 0);
    document.body.style.overflow = "hidden";

    console.log('Adding dialog to body');
    document.body.appendChild(dialog);
    document.head.appendChild(styleSheet);
    console.log('Showing modal');
    dialog.showModal();
})();