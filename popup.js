document.getElementById('kindle').addEventListener('click', () => {
    chrome.runtime.sendMessage({action: 'openKindle'});
    window.close();
});

document.getElementById('ku').addEventListener('click', () => {
    chrome.runtime.sendMessage({action: 'openKU'});
    window.close();
});
