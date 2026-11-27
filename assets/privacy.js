(function () {
    'use strict';
    var storageKey = 'denfetch-cookie-consent-v1';
    var dialog = document.getElementById('cookie-dialog');
    var settings = document.getElementById('cookie-settings');
    var options = document.getElementById('cookie-options');
    var customise = document.getElementById('cookie-customise');
    var save = document.getElementById('cookie-save');
    var close = document.getElementById('cookie-close');
    var description = document.getElementById('cookie-description');
    var categories = ['functional', 'analytics', 'performance', 'advertisement'];
    var consent = null;
    try {
        var stored = JSON.parse(localStorage.getItem(storageKey));
        if (stored && stored.version === 1 && stored.necessary === true &&
            stored.expiresAt > Date.now() && categories.every(function (category) {
                return typeof stored[category] === 'boolean';
            })) consent = stored;
    } catch (error) { /* The notice also works when browser storage is unavailable. */ }

    function showPreferences(show) {
        options.hidden = !show;
        save.hidden = !show;
        customise.hidden = show;
        close.hidden = !show;
        description.hidden = show;
        dialog.classList.toggle('is-preferences', show);
        dialog.setAttribute('aria-describedby', show ? 'cookie-preference-description' : 'cookie-description');
        customise.setAttribute('aria-expanded', String(show));
        document.getElementById('cookie-title').textContent = show ?
            'Customise Consent Preferences' : 'We value your privacy';
        if (show) document.getElementById('cookie-title').focus();
    }

    function openNotice(preferences) {
        categories.forEach(function (category) {
            document.getElementById('cookie-' + category).checked = Boolean(consent && consent[category]);
        });
        showPreferences(preferences);
        if (!dialog.open) dialog.showModal();
    }

    function saveChoice(all) {
        var now = Date.now();
        consent = { version: 1, necessary: true, updatedAt: now, expiresAt: now + 180 * 86400000 };
        categories.forEach(function (category) {
            consent[category] = typeof all === 'boolean' ? all :
                document.getElementById('cookie-' + category).checked;
        });
        try { localStorage.setItem(storageKey, JSON.stringify(consent)); } catch (error) {}
        window.denFetchCookieConsent = Object.assign({}, consent);
        window.dispatchEvent(new CustomEvent('cookieconsentchange', { detail: Object.assign({}, consent) }));
        dialog.close();
        settings.hidden = false;
        settings.focus();
    }

    customise.addEventListener('click', function () { showPreferences(options.hidden); });
    document.getElementById('cookie-accept').addEventListener('click', function () { saveChoice(true); });
    document.getElementById('cookie-reject').addEventListener('click', function () { saveChoice(false); });
    save.addEventListener('click', function () { saveChoice(); });
    settings.addEventListener('click', function () { openNotice(true); });
    function closePreferences() {
        if (consent) dialog.close();
        else { showPreferences(false); customise.focus(); }
    }
    close.addEventListener('click', closePreferences);
    dialog.addEventListener('cancel', function (event) {
        if (!consent) { event.preventDefault(); closePreferences(); }
    });
    document.getElementById('cookie-show-more').addEventListener('click', function (event) {
        var extra = document.getElementById('cookie-more-description');
        extra.hidden = !extra.hidden;
        event.currentTarget.textContent = extra.hidden ? 'Show more' : 'Show less';
        event.currentTarget.setAttribute('aria-expanded', String(!extra.hidden));
    });
    dialog.querySelectorAll('.cookie-category-toggle').forEach(function (button) {
        button.addEventListener('click', function () {
            var panel = document.getElementById(button.getAttribute('aria-controls'));
            panel.hidden = !panel.hidden;
            button.setAttribute('aria-expanded', String(!panel.hidden));
        });
    });
    window.denFetchCookieConsent = consent ? Object.assign({}, consent) : {
        necessary: true, functional: false, analytics: false, performance: false, advertisement: false
    };
    if (!consent) openNotice(false);
    else settings.hidden = false;
}());
