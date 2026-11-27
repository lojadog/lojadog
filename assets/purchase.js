(function () {
    'use strict';
    var products = JSON.parse(document.getElementById('product-detail-data').textContent);
    var quantity = document.getElementById('pd-quantity');
    var decrease = document.getElementById('pd-quantity-minus');
    var increase = document.getElementById('pd-quantity-plus');
    var status = document.getElementById('pd-order-status');
    var dialog = document.getElementById('store-cart');
    var storageKey = 'denfetch-cart-v1';
    var unitPriceCents = 1999;
    var currencyFormatter = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
    var cart = [];

    function productId() {
        var match = /^#(?:product|produto)-(\d+)$/.exec(location.hash);
        return match && products[match[1]] ? match[1] : null;
    }
    function validOption(product, type, value) {
        var options = product[type] || [];
        return options.length ? options.some(function (option) { return option.name === value; }) : value === '';
    }
    try {
        var saved = JSON.parse(localStorage.getItem(storageKey));
        if (Array.isArray(saved)) {
            cart = saved.filter(function (item) {
                return item && products[item.id] && Number.isInteger(item.quantity) && item.quantity >= 1 && item.quantity <= 99 &&
                    validOption(products[item.id], 'colors', item.color) && validOption(products[item.id], 'sizes', item.size);
            });
        }
    } catch (error) {}

    function setQuantity(value) {
        var number = Number(value);
        quantity.value = Number.isFinite(number) ? Math.max(1, Math.min(99, Math.floor(number))) : 1;
        decrease.disabled = Number(quantity.value) === 1;
        increase.disabled = Number(quantity.value) === 99;
    }
    function totalItems() { return cart.reduce(function (total, item) { return total + item.quantity; }, 0); }
    function updateHeader() {
        var count = totalItems();
        document.querySelectorAll('.header-cart-link .cart-icon strong').forEach(function (badge) { badge.textContent = count; });
        document.querySelectorAll('.header-cart-link').forEach(function (link) { link.setAttribute('aria-label', 'Open cart, ' + count + ' items'); });
        document.querySelectorAll('.header-cart-link .cart-price').forEach(function (price) { price.textContent = count ? 'Cart' : '$0.00'; });
        document.querySelectorAll('.widget_shopping_cart_content').forEach(function (container) {
            container.replaceChildren();
            var message = document.createElement('p');
            message.textContent = count ? count + ' items in your cart.' : 'No products in the cart.';
            container.appendChild(message);
        });
    }
    function persist() {
        try { localStorage.setItem(storageKey, JSON.stringify(cart)); } catch (error) {}
        updateHeader();
    }
    function renderCart(review) {
        document.getElementById('store-cart-title').textContent = review ? 'Review your selection' : 'Your cart';
        var list = document.getElementById('store-cart-items');
        list.replaceChildren();
        document.getElementById('store-cart-empty').hidden = cart.length > 0;
        cart.forEach(function (item, index) {
            var product = products[item.id];
            var color = (product.colors || []).find(function (option) { return option.name === item.color; });
            var row = document.createElement('li');
            row.className = 'store-cart-item';
            var image = document.createElement('img');
            image.src = color ? color.image : product.photo || product.imagem;
            image.alt = product.name;
            var info = document.createElement('div');
            var name = document.createElement('h3');
            name.textContent = product.name;
            var details = document.createElement('p');
            details.textContent = [item.color ? 'Color: ' + item.color : '', item.size ? 'Size: ' + item.size : '', 'Quantity: ' + item.quantity].filter(Boolean).join(' · ');
            var remove = document.createElement('button');
            remove.type = 'button';
            remove.className = 'store-cart-remove';
            remove.textContent = 'Remove';
            remove.setAttribute('aria-label', 'Remove ' + product.name);
            remove.addEventListener('click', function () {
                cart.splice(index, 1);
                persist();
                renderCart(false);
                var next = list.querySelectorAll('.store-cart-remove')[Math.min(index, cart.length - 1)];
                (next || document.getElementById('store-cart-close')).focus();
            });
            info.append(name, details);
            var linePrice = document.createElement('p');
            linePrice.className = 'store-cart-price';
            linePrice.textContent = currencyFormatter.format(unitPriceCents / 100) + ' each · ' + currencyFormatter.format(unitPriceCents * item.quantity / 100);
            info.appendChild(linePrice);
            row.append(image, info, remove);
            list.appendChild(row);
        });
        var count = totalItems();
        document.getElementById('store-cart-count').textContent = count + (count === 1 ? ' item' : ' items');
        document.getElementById('store-cart-total').textContent = 'Subtotal: ' + currencyFormatter.format(unitPriceCents * count / 100);
    }
    function openCart(review) {
        renderCart(review);
        if (!dialog.open) dialog.showModal();
    }
    function addItem(review) {
        var id = productId();
        if (!id) return;
        var product = products[id];
        var selectedColor = document.querySelector('.pd-color-option[aria-pressed="true"]');
        var selectedSize = document.querySelector('.pd-size-option[aria-pressed="true"]');
        var color = selectedColor ? selectedColor.dataset.colorName : '';
        var size = selectedSize ? selectedSize.textContent : '';
        if (!validOption(product, 'colors', color) || !validOption(product, 'sizes', size)) {
            status.textContent = 'Please choose a color and size before continuing.';
            var target = !validOption(product, 'colors', color) ? document.querySelector('.pd-color-option') : document.querySelector('.pd-size-option');
            if (target) target.focus();
            return;
        }
        setQuantity(quantity.value);
        var existing = cart.find(function (item) { return item.id === id && item.color === color && item.size === size; });
        if (existing && existing.quantity + Number(quantity.value) > 99) {
            status.textContent = 'Your cart can hold up to 99 of the same item. Reduce the quantity to continue.';
            return;
        }
        if (existing) existing.quantity += Number(quantity.value);
        else cart.push({ id: id, color: color, size: size, quantity: Number(quantity.value) });
        persist();
        status.textContent = 'Added to cart. ' + totalItems() + (totalItems() === 1 ? ' item saved.' : ' items saved.');
        if (review) openCart(true);
    }
    decrease.addEventListener('click', function () { setQuantity(Number(quantity.value) - 1); });
    increase.addEventListener('click', function () { setQuantity(Number(quantity.value) + 1); });
    quantity.addEventListener('change', function () { setQuantity(quantity.value); });
    document.getElementById('pd-add-cart').addEventListener('click', function () { addItem(false); });
    document.getElementById('pd-buy-now').addEventListener('click', function () { addItem(true); });
    document.getElementById('store-cart-close').addEventListener('click', function () { dialog.close(); });
    document.getElementById('store-cart-continue').addEventListener('click', function () { dialog.close(); });
    document.getElementById('store-cart-checkout').addEventListener('click', async function () {
        var button = this;
        var notice = document.getElementById('store-cart-notice');
        if (!cart.length || button.disabled) return;
        button.disabled = true;
        button.textContent = 'Opening secure checkout…';
        notice.textContent = 'Connecting to Stripe securely…';
        try {
            var response = await fetch('/api/create-checkout-session', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ items: cart })
            });
            var result = await response.json();
            if (!response.ok || !result.url) throw new Error(result.error || 'Checkout is not configured yet.');
            window.location.assign(result.url);
        } catch (error) {
            notice.textContent = error.message || 'Could not open checkout. Please try again.';
            button.disabled = false;
            button.textContent = 'Checkout with Stripe';
        }
    });
    document.getElementById('pd-privacy-settings').addEventListener('click', function () { document.getElementById('cookie-settings').click(); });
    document.addEventListener('click', function (event) {
        var link = event.target.closest && event.target.closest('.header-cart-link');
        if (!link || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        openCart(false);
    }, true);
    window.addEventListener('hashchange', function () { setQuantity(1); status.textContent = ''; });
    setQuantity(1);
    updateHeader();
}());
