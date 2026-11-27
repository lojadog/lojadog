(function () {
    'use strict';
    var hero = document.getElementById('home-hero');
    var image = document.getElementById('hero-image');
    var title = document.getElementById('hero-title');
    var shopButton = hero.querySelector('.cddm-shop-button');
    var dots = hero.querySelectorAll('.cddm-hero-dot');
    var slides = [
        { image: 'assets/hero-dog.jpg', alt: 'A happy Beagle enjoying the outdoors', position: '71% 80%', button: 'SHOP NOW', lines: ['Your One-Stop Shop For', 'Finding The Best Deals'] },
        { image: 'assets/hero-dog-second.jpg', alt: 'A Beagle standing in a golden field at sunset', position: '2% 26%', button: 'SHOP NOW!', lines: ['Meet Our Best Deals', 'Over 20 Amazing Items'] }
    ];
    var currentSlide = 0;
    var timer;
    var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    var secondImage = new Image();
    secondImage.src = slides[1].image;

    function showSlide(index) {
        currentSlide = index;
        var slide = slides[index];
        image.src = slide.image;
        image.alt = slide.alt;
        hero.dataset.slide = String(index + 1);
        shopButton.textContent = slide.button;
        title.replaceChildren(document.createTextNode(slide.lines[0]), document.createElement('br'), document.createTextNode(slide.lines[1]));
        dots.forEach(function (item, itemIndex) { item.setAttribute('aria-pressed', String(itemIndex === index)); });
    }

    document.querySelectorAll('.cddm-product').forEach(function (card) {
        var info = card.querySelector('.cddm-product-info');
        if (!info || info.querySelector('.cddm-product-price')) return;
        var price = document.createElement('p');
        price.className = 'cddm-product-price';
        price.textContent = '$19.99';
        info.appendChild(price);
    });

    function stopRotation() { window.clearInterval(timer); }
    function startRotation() {
        stopRotation();
        if (reducedMotion.matches) return;
        timer = window.setInterval(function () {
            var cookieDialog = document.getElementById('cookie-dialog');
            if (document.hidden || (cookieDialog && cookieDialog.open) || hero.matches(':hover') || hero.contains(document.activeElement)) return;
            showSlide((currentSlide + 1) % slides.length);
        }, 6000);
    }
    dots.forEach(function (dot, index) {
        dot.addEventListener('click', function () {
            showSlide(index);
            stopRotation();
        });
    });
    hero.addEventListener('focusin', stopRotation);
    hero.addEventListener('pointerenter', stopRotation);
    hero.addEventListener('pointerleave', startRotation);
    reducedMotion.addEventListener('change', startRotation);
    startRotation();
}());
