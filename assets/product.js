(function () {
    'use strict';
    var products = JSON.parse(document.getElementById('product-detail-data').textContent);
    var home = document.getElementById('storefront-home');
    var detail = document.getElementById('product-detail');
    var title = document.getElementById('pd-title');
    var image = document.getElementById('pd-image');
    var zoom = document.getElementById('product-zoom');
    var zoomImage = document.getElementById('product-zoom-image');
    var originalTitle = document.title;
    var lastProductId = null;
    var homeScroll = 0;
    var gallery = [];
    var currentProduct = null;
    var tabs = Array.from(detail.querySelectorAll('[role="tab"]'));

    function groupProductsByCategory() {
        var collection = document.querySelector('.cddm-products');
        var originalGrid = collection && collection.querySelector(':scope > .cddm-grid');
        if (!collection || !originalGrid) return;

        var categories = new Map();
        var allProducts = [];
        Array.from(originalGrid.querySelectorAll(':scope > .cddm-product')).forEach(function (card) {
            var match = /^produto-(\d+)$/.exec(card.id);
            var product = match && products[match[1]];
            if (!product) return;
            var entry = { card: card, name: product.name || '' };
            allProducts.push(entry);
            var category = product.category || 'Other products';
            if (!categories.has(category)) categories.set(category, []);
            categories.get(category).push(entry);
        });

        var priority = [
            'Dog Jackets', 'Dog Jumpsuits', 'Dog Pajamas', 'Dog Sweaters', 'Dog Vests',
            'Harness Jackets', 'Harnesses & Leashes', 'Pet Coats', 'Pet Hoodies',
            'Pet Mats & Beds', 'Pet Sweaters', 'Other products'
        ];
        var orderedCategories = Array.from(categories.keys()).sort(function (a, b) {
            var aIndex = priority.indexOf(a);
            var bIndex = priority.indexOf(b);
            if (aIndex < 0) aIndex = priority.length;
            if (bIndex < 0) bIndex = priority.length;
            return aIndex - bIndex || a.localeCompare(b);
        });
        var layout = document.createElement('div');
        layout.className = 'cddm-catalog-layout';
        var directory = document.createElement('nav');
        directory.className = 'cddm-category-directory';
        directory.setAttribute('aria-label', 'Browse product categories');
        var panel = document.createElement('div');
        panel.className = 'cddm-catalog-panel';
        var panelHeading = document.createElement('h3');
        panelHeading.className = 'cddm-category-title';
        panelHeading.id = 'cddm-current-category';
        var productGrid = document.createElement('div');
        productGrid.className = 'cddm-products-category-grid';
        productGrid.id = 'cddm-product-results';
        var allButton = document.createElement('button');
        allButton.type = 'button';
        allButton.className = 'cddm-category-choice';
        allButton.textContent = 'All products';
        allButton.setAttribute('aria-controls', productGrid.id);
        allButton.setAttribute('aria-expanded', 'false');
        directory.appendChild(allButton);

        var featuredIds = new Set(Array.from(document.querySelectorAll('#hot-deals .cddm-hot-card[href]'))
            .map(function (link) { var match = /#(?:product|produto)-(\d+)/.exec(link.getAttribute('href') || ''); return match && match[1]; })
            .filter(Boolean));
        var featuredProducts = allProducts.filter(function (entry) {
            var match = /^produto-(\d+)$/.exec(entry.card.id);
            return match && !featuredIds.has(match[1]);
        }).slice(0, 10);
        panelHeading.textContent = '10 featured products';
        panel.append(panelHeading, productGrid);
        var categoryControls = [];

        orderedCategories.forEach(function (category) {
            var categoryButton = document.createElement('button');
            categoryButton.type = 'button';
            categoryButton.className = 'cddm-category-choice';
            categoryButton.textContent = category;
            categoryButton.setAttribute('aria-controls', productGrid.id);
            categoryButton.setAttribute('aria-expanded', 'false');
            directory.appendChild(categoryButton);
            categoryControls.push({ button: categoryButton, entries: categories.get(category), name: category });
        });

        originalGrid.remove();
        layout.append(directory, panel);
        collection.appendChild(layout);

        function showResults(entries, heading, selectedButton) {
            productGrid.replaceChildren();
            entries.forEach(function (entry) { productGrid.appendChild(entry.card); });
            categoryControls.forEach(function (entry) {
                entry.button.setAttribute('aria-expanded', String(entry.button === selectedButton));
            });
            allButton.setAttribute('aria-expanded', String(allButton === selectedButton));
            panelHeading.textContent = heading;
            if (window.matchMedia('(max-width: 760px)').matches) {
                panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
        }

        categoryControls.forEach(function (entry) {
            entry.button.addEventListener('click', function () {
                showResults(entry.entries.slice().sort(function (a, b) { return a.name.localeCompare(b.name); }), entry.name, entry.button);
            });
        });
        allButton.addEventListener('click', function () { showResults(allProducts, 'All products', allButton); });
        showResults(featuredProducts, '10 featured products', null);
    }

    function selectPhoto(index) {
        var photo = gallery[index];
        if (!photo) return;
        image.src = photo.src;
        image.alt = photo.alt;
        document.getElementById('pd-photo-caption').textContent = photo.alt + ' · ' + (index + 1) + ' / ' + gallery.length;
        document.querySelectorAll('.pd-thumbnail').forEach(function (button, buttonIndex) {
            button.setAttribute('aria-pressed', String(buttonIndex === index));
        });
        var matchingColors = currentProduct ? (currentProduct.colors || []).filter(function (color) { return color.photoIndex === index; }) : [];
        var matchingColor = matchingColors.length === 1 ? matchingColors[0] : null;
        if (matchingColor) {
            document.getElementById('pd-color-name').textContent = matchingColor.name;
            document.querySelectorAll('.pd-color-option').forEach(function (button) {
                button.setAttribute('aria-pressed', String(Number(button.dataset.colorIndex) === currentProduct.colors.indexOf(matchingColor)));
            });
        }
    }

    function renderGallery(product) {
        var fallbackPhoto = product.photo || product.imagem;
        gallery = Array.isArray(product.gallery) && product.gallery.length
            ? product.gallery.map(function (photo, index) {
                if (photo && typeof photo.src === 'string' && photo.src) {
                    return { src: photo.src, alt: photo.alt || product.name };
                }
                return { src: fallbackPhoto, alt: product.name + ' - product photo ' + (index + 1) };
            })
            : [{ src: fallbackPhoto, alt: product.name }];
        var thumbnails = document.getElementById('pd-thumbnails');
        thumbnails.replaceChildren();
        thumbnails.hidden = gallery.length < 2;
        document.querySelector('.pd-gallery-layout').classList.toggle('has-multiple', gallery.length > 1);
        gallery.forEach(function (photo, index) {
            var button = document.createElement('button');
            button.type = 'button';
            button.className = 'pd-thumbnail';
            button.setAttribute('aria-label', 'View photo ' + (index + 1) + ': ' + photo.alt);
            button.setAttribute('aria-pressed', 'false');
            var thumbnail = document.createElement('img');
            thumbnail.src = photo.src;
            thumbnail.alt = '';
            thumbnail.loading = 'lazy';
            button.appendChild(thumbnail);
            button.addEventListener('click', function () { selectPhoto(index); });
            thumbnails.appendChild(button);
        });
        selectPhoto(0);
    }

    function renderVariants(product) {
        var variants = document.getElementById('pd-variants');
        var colors = document.getElementById('pd-color-options');
        var sizes = document.getElementById('pd-size-options');
        var guide = document.getElementById('pd-size-guide');
        colors.replaceChildren();
        colors.style.setProperty('--color-columns', String(product.colorColumns || 7));
        sizes.replaceChildren();
        guide.replaceChildren();
        guide.hidden = true;
        document.getElementById('pd-size-guide-toggle').setAttribute('aria-expanded', 'false');
        document.getElementById('pd-color-name').textContent = 'Choose a color';
        document.getElementById('pd-size-name').textContent = 'Choose a size';
        document.getElementById('pd-size-measurements').textContent = '';
        var hasColors = product.colors && product.colors.length;
        var hasSizes = product.sizes && product.sizes.length;
        var hasMeasurements = hasSizes && product.sizes.every(function (size) {
            return size.chest != null && size.neck != null && size.back != null;
        });
        document.getElementById('pd-size-guide-toggle').hidden = !hasMeasurements;
        variants.hidden = !hasColors && !hasSizes;
        document.getElementById('pd-colors').hidden = !hasColors;
        document.getElementById('pd-sizes').hidden = !hasSizes;
        (product.colors || []).forEach(function (color, colorIndex) {
            var button = document.createElement('button');
            button.type = 'button';
            button.className = 'pd-color-option';
            button.setAttribute('aria-pressed', 'false');
            button.setAttribute('aria-label', color.name);
            button.dataset.colorName = color.name;
            button.dataset.colorIndex = String(colorIndex);
            button.title = color.name;
            var swatch = document.createElement('img');
            swatch.src = color.image;
            swatch.alt = '';
            swatch.width = 80;
            swatch.height = 80;
            swatch.loading = 'lazy';
            var photoFrame = document.createElement('span');
            photoFrame.className = 'pd-color-photo';
            photoFrame.appendChild(swatch);
            var label = document.createElement('span');
            label.className = 'pd-color-label';
            label.textContent = color.name;
            button.append(photoFrame, label);
            button.addEventListener('click', function () {
                selectPhoto(color.photoIndex || 0);
                colors.querySelectorAll('button').forEach(function (item) { item.setAttribute('aria-pressed', String(item === button)); });
                document.getElementById('pd-color-name').textContent = color.name;
            });
            colors.appendChild(button);
        });
        if (hasColors && !product.requireColorSelection) colors.querySelector('button').click();
        (product.sizes || []).forEach(function (size) {
            var button = document.createElement('button');
            button.type = 'button';
            button.className = 'pd-size-option';
            button.textContent = size.name;
            button.setAttribute('aria-label', 'Size ' + size.name);
            button.setAttribute('aria-pressed', 'false');
            button.addEventListener('click', function () {
                sizes.querySelectorAll('button').forEach(function (item) { item.setAttribute('aria-pressed', String(item === button)); });
                document.getElementById('pd-size-name').textContent = size.name;
                document.getElementById('pd-size-measurements').textContent = hasMeasurements ? 'Chest: ' + size.chest + ' cm · Neck: ' + size.neck + ' cm · Back: ' + size.back + ' cm' : '';
            });
            sizes.appendChild(button);
        });
        if (hasMeasurements) {
            var table = document.createElement('table');
            var caption = document.createElement('caption');
            caption.textContent = 'Size guide (cm)';
            table.appendChild(caption);
            var head = table.createTHead().insertRow();
            ['Size', 'Chest', 'Neck', 'Back length'].forEach(function (text) {
                var th = document.createElement('th');
                th.scope = 'col';
                th.textContent = text;
                head.appendChild(th);
            });
            var body = table.createTBody();
            product.sizes.forEach(function (size) {
                var row = body.insertRow();
                [size.name, size.chest, size.neck, size.back].forEach(function (value) { row.insertCell().textContent = value; });
            });
            guide.appendChild(table);
            var note = document.createElement('p');
            note.textContent = product.sizeGuideNote || 'Allow 1–2 cm for manual measurement differences. Measure your pet before selecting a size.';
            guide.appendChild(note);
        }
    }

    function selectTab(tab) {
        tabs.forEach(function (item) {
            var selected = item === tab;
            item.setAttribute('aria-selected', String(selected));
            item.tabIndex = selected ? 0 : -1;
            document.getElementById(item.getAttribute('aria-controls')).hidden = !selected;
        });
    }

    function renderProduct(id) {
        var product = products[id];
        if (!product) return false;
        currentProduct = product;
        if (!home.hidden) homeScroll = window.scrollY;
        lastProductId = id;
        title.textContent = product.name;
        var price = document.getElementById('pd-price');
        if (price) price.textContent = '$19.99 USD';
        renderGallery(product);
        renderVariants(product);
        if (Number.isInteger(product.defaultPhotoIndex)) selectPhoto(product.defaultPhotoIndex);
        document.getElementById('pd-summary').textContent = product.about;
        document.getElementById('pd-description').textContent = product.descricao;
        document.getElementById('pd-about').textContent = product.about;
        document.getElementById('pd-reference').textContent = id;
        document.getElementById('pd-category').textContent = product.category;
        document.getElementById('pd-info-reference').textContent = id;
        document.getElementById('pd-info-category').textContent = product.category;
        var features = document.getElementById('pd-features');
        features.replaceChildren();
        product.features.forEach(function (feature) {
            var li = document.createElement('li');
            li.textContent = feature;
            features.appendChild(li);
        });
        selectTab(tabs[0]);
        home.hidden = true;
        detail.hidden = false;
        document.title = product.name + ' | Den & Fetch';
        window.scrollTo(0, 0);
        title.focus({ preventScroll: true });
        return true;
    }

    function route() {
        var match = /^#(?:product|produto)-(\d+)$/.exec(window.location.hash);
        if (match && renderProduct(match[1])) return;
        var wasViewingProduct = !detail.hidden;
        detail.hidden = true;
        home.hidden = false;
        document.title = originalTitle;
        if (zoom.open) zoom.close();
        if (wasViewingProduct) {
            if (window.location.hash === '#products-title') {
                document.getElementById('products-title').scrollIntoView();
            } else {
                window.scrollTo(0, homeScroll);
            }
            var link = lastProductId && document.querySelector('.cddm-product-link[href="#product-' + lastProductId + '"]');
            if (link) link.focus({ preventScroll: true });
        }
    }

    document.addEventListener('click', function (event) {
        var link = event.target.closest && event.target.closest('a');
        if (!link || event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        var hash = link.getAttribute('href');
        if (!/^#(?:product|produto)-\d+$/.test(hash || '')) return;
        if (window.location.hash === hash) {
            event.preventDefault();
            route();
        }
    });
    window.addEventListener('hashchange', route);
    document.getElementById('pd-size-guide-toggle').addEventListener('click', function () {
        var guide = document.getElementById('pd-size-guide');
        guide.hidden = !guide.hidden;
        this.setAttribute('aria-expanded', String(!guide.hidden));
    });
    tabs.forEach(function (tab, index) {
        tab.addEventListener('click', function () { selectTab(tab); });
        tab.addEventListener('keydown', function (event) {
            var target;
            if (event.key === 'ArrowRight') target = tabs[(index + 1) % tabs.length];
            if (event.key === 'ArrowLeft') target = tabs[(index + tabs.length - 1) % tabs.length];
            if (event.key === 'Home') target = tabs[0];
            if (event.key === 'End') target = tabs[tabs.length - 1];
            if (target) { event.preventDefault(); selectTab(target); target.focus(); }
        });
    });
    document.getElementById('pd-open-zoom').addEventListener('click', function () {
        zoomImage.src = image.src;
        zoomImage.alt = image.alt;
        zoom.showModal();
    });
    document.getElementById('product-zoom-close').addEventListener('click', function () { zoom.close(); });
    groupProductsByCategory();
    route();
}());
