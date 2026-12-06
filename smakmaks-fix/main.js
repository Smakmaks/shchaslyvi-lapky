import Cart from"./cart.js?2";import Catalog from"./catalog.js";import Checkout from"./checkout.js?15";import Form from"./form.js?8";import Popup from"./popup.js";import{slideDown,slideUp}from"./slide.js";import Sliders from"./sliders.js?2";let body=document.body,html=document.documentElement,menu=document.querySelectorAll(".header__burger, .header__nav, body"),nav=document.querySelectorAll(".header__nav"),header=document.querySelector(".header"),mobileTimeline;function toggleNavMenu(){nav.forEach(e=>{e.classList.add("is-active-transition")}),setTimeout(()=>{menu.forEach(e=>e.classList.toggle("is-mobile-nav-active"))},0),mobileTimeline&&clearTimeout(mobileTimeline),mobileTimeline=setTimeout(()=>{nav.forEach(e=>e.classList.remove("is-active-transition"))},350)}body.addEventListener("click",function(o){var e=e=>o.target.closest(e),i=(e(".header__burger")&&toggleNavMenu(),e(".header__nav-list a"));if(i){i=i.getAttribute("href");if(i?.includes("#")){let e=i.split("#").pop()?.split("?")[0],t=document.getElementById(e);e&&t&&(o.preventDefault(),body.classList.contains("is-mobile-nav-active")&&toggleNavMenu(),setTimeout(()=>{t.scrollIntoView({block:"start",behavior:"smooth"})},window.innerWidth<992?300:0))}}var i=e(".footer__nav a"),i=(i&&(i=i.getAttribute("href"))?.includes("#")&&(i=i.split("#").pop()?.split("?")[0],t=document.getElementById(i),i)&&t&&(o.preventDefault(),t.scrollIntoView({behavior:"smooth"})),e(".messenger__target")),t=(i&&(t=i.closest(".messenger").classList.toggle("is-open"),i.setAttribute("aria-expanded",t?"true":"false")),!e(".messenger")&&document.querySelector(".messenger.is-open")&&((i=document.querySelector(".messenger.is-open")).classList.remove("is-open"),i.querySelector(".messenger__target").setAttribute("aria-expanded","false")),e(".catalog-filter__target")),i=(t&&t.closest(".catalog-filter").classList.toggle("is-active"),e(".pagination a"));i&&!i.closest("[data-pager]")&&(o.preventDefault(),t=i.closest("section"),i=i.closest("section").querySelector("[data-pagination-anchor]"))&&!t.classList.contains("is-page-changing")&&i.scrollIntoView({behavior:"smooth"});let s=e(".thank-you__bank-copy");s&&(t=s.dataset.copy,navigator.clipboard.writeText(t).then(()=>{s.classList.add("is-copied");let e=s.innerHTML;s.querySelector("span").textContent="Скопійовано!",setTimeout(()=>{s.classList.remove("is-copied"),s.innerHTML=e},2e3)}));i=e(".catalog__text-toggle-view");i&&((t=i.closest(".catalog__text-wrapper")).classList.contains("is-active")?(t.classList.remove("is-active"),slideUp(t.querySelector(".catalog__text"),500,100),i.querySelector("span").textContent="Показати все",i.setAttribute("aria-label","Показати все")):(t.classList.add("is-active"),slideDown(t.querySelector(".catalog__text"),500),i.querySelector("span").textContent="Сховати",i.setAttribute("aria-label","Сховати")))});let imageAspectRatio=document.querySelectorAll(".image-aspect-ratio, figure img");function resize(){header&&html.style.setProperty("--height-header",header.offsetHeight+"px"),html.style.setProperty("--vh",(.01*window.innerHeight).toFixed(2)+"px"),html.classList.contains("fslightbox-open")||html.style.setProperty("--scrollbar-width",window.innerWidth-body.offsetWidth+"px")}imageAspectRatio.forEach(e=>{var[t,o]=[e.getAttribute("width"),e.getAttribute("height")];t&&o&&e.style.setProperty("--aspect-ratio",t+" / "+o)}),resize(),window.addEventListener("resize",resize),new Sliders,new Form,new Cart,new Checkout,new Catalog;let popup=new Popup;popup.init();

const deferredPictures = document.querySelectorAll("[data-deferred-picture]");
const loadDeferredPicture = (picture) => {
	picture.querySelectorAll("[data-srcset]").forEach((source) => {
		source.srcset = source.dataset.srcset;
		source.removeAttribute("data-srcset");
	});
	picture.querySelectorAll("[data-src]").forEach((image) => {
		image.src = image.dataset.src;
		image.removeAttribute("data-src");
	});
	picture.removeAttribute("data-deferred-picture");
};

if ("IntersectionObserver" in window) {
	const deferredPictureObserver = new IntersectionObserver((entries, observer) => {
		entries.forEach((entry) => {
			if (!entry.isIntersecting) return;
			loadDeferredPicture(entry.target);
			observer.unobserve(entry.target);
		});
	}, { rootMargin: "0px" });
	deferredPictures.forEach((picture) => deferredPictureObserver.observe(picture));
} else {
	deferredPictures.forEach(loadDeferredPicture);
}
