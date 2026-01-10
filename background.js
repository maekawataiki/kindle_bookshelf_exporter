chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.action === 'openKindle') {
        chrome.tabs.create({ url: "https://www.amazon.co.jp/hz/mycd/digital-console/contentlist/booksAll/" }, (tab) => {
            chrome.tabs.onUpdated.addListener(function listener(tabId, info) {
                if (tabId === tab.id && info.status === 'complete') {
                    chrome.tabs.onUpdated.removeListener(listener);
                    chrome.scripting.executeScript({
                        target: {tabId: tab.id},
                        files: ['content.js'],            
                        world: 'MAIN'
                    });
                }
            });
        });
    } else if (message.action === 'openKU') {
        chrome.tabs.create({ url: "https://www.amazon.co.jp/gp/kindle/ku/ku_central" }, (tab) => {
            chrome.tabs.onUpdated.addListener(function listener(tabId, info) {
                if (tabId === tab.id && info.status === 'complete') {
                    chrome.tabs.onUpdated.removeListener(listener);
                    chrome.scripting.executeScript({
                        target: {tabId: tab.id},
                        files: ['content.js'],            
                        world: 'MAIN'
                    });
                }
            });
        });
    }
});
