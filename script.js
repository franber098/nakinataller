document.addEventListener('DOMContentLoaded', () => {
    /* --- WHATSAPP: cambiá el número acá (código de país + área + número, sin + ni espacios) --- */
    const WHATSAPP = '5491100000000';
    document.querySelectorAll('[data-wa]').forEach(a => {
        a.href = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(a.dataset.wa)}`;
    });

    /* --- DIRECCIÓN DEL TALLER: cambiala acá y se actualiza el mapa, el botón "Cómo llegar" y el footer. --- */
    const DIRECCION = 'Ávalos y Echeverría, Villa Urquiza, CABA';
    const consulta = encodeURIComponent(`${DIRECCION}, Buenos Aires, Argentina`);
    document.querySelectorAll('[data-direccion]').forEach(el => { el.textContent = DIRECCION; });
    document.querySelectorAll('[data-maps-dir]').forEach(a => {
        a.href = `https://www.google.com/maps/dir/?api=1&destination=${consulta}`;
    });
    document.querySelectorAll('[data-maps-link]').forEach(a => {
        a.href = `https://www.google.com/maps/search/?api=1&query=${consulta}`;
    });
    document.querySelectorAll('[data-maps-embed]').forEach(f => {
        const src = `https://www.google.com/maps?q=${consulta}&z=15&output=embed`;
        if (f.getAttribute('src') !== src) f.setAttribute('src', src);
    });

    /* ¿La persona pidió "reducir movimiento" en su celu o compu? */
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    /* =========================================================
       PROCESO — los anillos se dibujan a medida que bajás
       Cómo evitamos que se trabe:
       1. MEDIR una sola vez (y de nuevo solo si cambia el tamaño de la
          página): guardamos dónde empieza y cuánto mide cada paso.
       2. Al hacer scroll NO medimos nada: con la posición del scroll y
          esas medidas guardadas calculamos todo con cuentas simples.
       3. Un solo cálculo por cuadro (requestAnimationFrame), y solo
          mientras la sección está en pantalla (IntersectionObserver).
       4. Cada anillo se dibuja de a poco, siguiendo el scroll, con un
          pequeño "suavizado" para que no avance a saltos con la ruedita.
       5. Las clases y el número se cambian solo cuando realmente cambian.
       ========================================================= */
    const proceso = document.getElementById('proceso');
    if (proceso) {
        const pasos = [...proceso.querySelectorAll('.paso')];
        const anillos = [...proceso.querySelectorAll('.anillo')];
        const num = proceso.querySelector('.proceso-num');

        // Largo real de cada anillo (los de adentro son más cortos que los de afuera)
        const largos = anillos.map(a => a.getTotalLength());
        anillos.forEach((a, i) => { a.style.strokeDasharray = largos[i]; });

        const actual = anillos.map(() => 0);   // cuánto está dibujado cada anillo ahora (0 a 1)
        const objetivo = anillos.map(() => 0); // cuánto debería estar dibujado según el scroll
        let medidas = [];       // { top, alto } de cada paso, medidos una sola vez
        let enPantalla = false;
        let pedido = false;     // ¿ya hay un cuadro pedido?
        let numPrevio = '';

        // 1. Medir (lectura de layout): solo al empezar, al cambiar el tamaño o al entrar en pantalla
        const medir = () => {
            const y = window.scrollY;
            medidas = pasos.map(p => {
                const r = p.getBoundingClientRect();
                return { top: r.top + y, alto: r.height };
            });
        };

        // 2. Calcular con cuentas (sin tocar el layout)
        const calcular = () => {
            const alto = window.innerHeight;
            const linea = window.scrollY + alto * 0.55; // la "línea de lectura", al 55% de la pantalla
            let activo = 0;

            medidas.forEach((m, i) => {
                const hecho = m.top < linea;
                if (hecho) activo = i + 1;
                const abajoEnPantalla = m.top + m.alto - window.scrollY;
                const esActivo = hecho && abajoEnPantalla > alto * 0.55 * 0.35;

                // 5. Clases: solo si cambian
                const p = pasos[i];
                if (p.classList.contains('is-done') !== hecho) p.classList.toggle('is-done', hecho);
                if (p.classList.contains('is-active') !== esActivo) p.classList.toggle('is-active', esActivo);

                // 4. El anillo i empieza a dibujarse un poco antes de que su paso llegue
                //    a la línea, y queda completo justo cuando llega.
                const recorrido = m.alto * 0.6;
                const progreso = (linea - (m.top - recorrido)) / recorrido;
                objetivo[i] = reduceMotion ? (hecho ? 1 : 0) : Math.min(1, Math.max(0, progreso));
            });

            const texto = String(Math.max(activo, 1)).padStart(2, '0');
            if (num && texto !== numPrevio) { num.textContent = texto; numPrevio = texto; }
        };

        // Dibuja los anillos acercándose de a poco al objetivo (suavizado).
        // Si todavía falta, pide otro cuadro; si ya llegó, se detiene.
        const pintar = () => {
            let falta = false;
            anillos.forEach((a, i) => {
                const dif = objetivo[i] - actual[i];
                if (dif === 0) return;
                if (reduceMotion || Math.abs(dif) < 0.002) {
                    actual[i] = objetivo[i];
                } else {
                    actual[i] += dif * 0.16; // avanza un 16% de lo que falta en cada cuadro
                    falta = true;
                }
                a.style.strokeDashoffset = (largos[i] * (1 - actual[i])).toFixed(2);
                a.style.opacity = (0.25 + 0.75 * actual[i]).toFixed(3);
            });
            return falta;
        };

        const cuadro = () => {
            pedido = false;
            calcular();
            if (pintar()) pedir();
        };
        const pedir = () => {
            if (pedido) return;
            pedido = true;
            requestAnimationFrame(cuadro);
        };

        // Estado inicial: anillos sin dibujar
        anillos.forEach((a, i) => {
            a.style.strokeDashoffset = largos[i];
            a.style.opacity = 0.25;
        });
        proceso.classList.add('proceso-js');
        medir();
        calcular();
        pintar();

        // 3. Solo trabajamos mientras la sección se ve
        if ('IntersectionObserver' in window) {
            new IntersectionObserver(([entrada]) => {
                enPantalla = entrada.isIntersecting;
                if (enPantalla) { medir(); pedir(); }
            }).observe(proceso);
        } else {
            enPantalla = true; // navegador viejo: siempre activo
        }

        window.addEventListener('scroll', () => { if (enPantalla) pedir(); }, { passive: true });

        // Si cambia el tamaño de la página (girar el celu, cargar una foto, llegar
        // las tipografías), volvemos a medir una vez.
        const remedir = () => { medir(); pedir(); };
        window.addEventListener('resize', remedir);
        if ('ResizeObserver' in window) new ResizeObserver(remedir).observe(document.body);
        if (document.fonts && document.fonts.ready) document.fonts.ready.then(remedir);
    }

    /* --- MODAL LOGIC (INSCRIPCIONES) --- */
    const modal = document.getElementById('enroll-modal');
    const openModalBtns = document.querySelectorAll('.open-modal-btn');
    const closeModalBtn = document.getElementById('btn-close-modal');
    const gotoFormBtn = document.getElementById('btn-goto-form');

    if (modal) {
        const openModal = () => {
            modal.classList.add('active');
            document.body.classList.add('body-blur');
        };

        const closeModal = () => {
            modal.classList.remove('active');
            document.body.classList.remove('body-blur');
        };

        openModalBtns.forEach(btn => btn.addEventListener('click', openModal));
        closeModalBtn.addEventListener('click', closeModal);

        // Close on overlay click
        modal.addEventListener('click', (e) => {
            if (e.target === modal) closeModal();
        });

        // "Ir al formulario" logic
        gotoFormBtn.addEventListener('click', () => {
            closeModal();
            const contactSection = document.getElementById('contact-section');
            if (contactSection) {
                contactSection.scrollIntoView({ behavior: 'smooth' });
                // Optional: focus first input
                const firstInput = contactSection.querySelector('input');
                if (firstInput) setTimeout(() => firstInput.focus(), 800);
            }
        });
    }

    /* --- FOOTER FORM LOGIC --- */
    const footerForm = document.getElementById('footer-unlock-form');
    const successMsg = document.getElementById('form-success-msg');

    if (footerForm) {
        footerForm.addEventListener('submit', (e) => {
            e.preventDefault();
            
            // Simular envío
            footerForm.style.opacity = '0.3';
            footerForm.style.pointerEvents = 'none';
            
            setTimeout(() => {
                footerForm.style.display = 'none';
                if (successMsg) {
                    successMsg.style.display = 'block';
                    successMsg.classList.add('animate-fade-in');
                }
            }, 1000);
        });
    }

    /* --- ACTIVE NAV LINK --- */
    const currentPath = window.location.pathname;
    const navLinks = document.querySelectorAll('.nav-link');
    navLinks.forEach(link => {
        const href = link.getAttribute('href');
        if (href === 'index.html' && (currentPath.endsWith('/') || currentPath.endsWith('index.html'))) {
            link.classList.add('active');
        } else if (href !== 'index.html' && currentPath.includes(href)) {
            link.classList.add('active');
        }
    });

    /* =========================================================
       ANIMACIÓN 1 — APARICIÓN SUAVE AL BAJAR (scroll reveal)
       Cada bloque de texto/foto sube unos píxeles y se vuelve visible
       cuando entra en pantalla. Dentro de un mismo bloque, los elementos
       aparecen uno detrás de otro con un pequeño retraso.

       Seguridad: el contenido SOLO se esconde si este código llega a
       ejecutarse completo (clase "reveal-ready" en <html>). Si el JS falla,
       tarda o el navegador es viejo, todo se ve normal desde el principio.
       Si la persona pidió "reducir movimiento", no se esconde nada.
       ========================================================= */
    if (!reduceMotion && 'IntersectionObserver' in window) {
        // Cada grupo: [contenedor, elementos de adentro que aparecen en cadena]
        const grupos = [
            ['.invitation-text', ':scope > *'],
            ['.invitation-photos', ':scope > *'],
            ['.ubicacion-texto', ':scope > *'],
            ['.ubicacion', ':scope > .ubicacion-mapa'],
            ['.proceso-intro', ':scope > *'],
            ['.proceso', ':scope > .proceso-cierre'],
            ['.fogones', ':scope > .fogon'],
            ['.fogones-text', ':scope > *'],
            ['.footer-content', ':scope > *'],
            ['.courses-intro', ':scope > *'],
            ['.courses-container', ':scope > .course-card'],
            ['.artistic-gallery', ':scope > .gallery-instruction']
        ];

        const elementos = [];
        grupos.forEach(([contenedor, hijos]) => {
            document.querySelectorAll(contenedor).forEach(grupo => {
                grupo.querySelectorAll(hijos).forEach((el, i) => {
                    el.classList.add('reveal');
                    // --reveal-i es el turno dentro del bloque: 0, 1, 2... (el CSS lo usa para el retraso)
                    el.style.setProperty('--reveal-i', i);
                    elementos.push(el);
                });
            });
        });

        // Cuando termina de aparecer, le sacamos la clase "reveal" para que el
        // elemento recupere sus propias transiciones (hovers, etc.) intactas.
        const limpiar = el => {
            el.classList.remove('reveal', 'is-visible');
            el.style.removeProperty('--reveal-i');
        };

        // IntersectionObserver: un "vigía" del navegador que avisa cuando un
        // elemento entra en la pantalla, sin tener que medir en cada scroll.
        const vigia = new IntersectionObserver(entradas => {
            entradas.forEach(entrada => {
                if (!entrada.isIntersecting) return;
                const el = entrada.target;
                vigia.unobserve(el); // aparece una sola vez
                el.classList.add('is-visible');
                el.addEventListener('transitionend', function fin(e) {
                    if (e.target !== el || e.propertyName !== 'opacity') return;
                    el.removeEventListener('transitionend', fin);
                    limpiar(el);
                });
                // Respaldo por si el evento "transitionend" no llega
                setTimeout(() => limpiar(el), 2500);
            });
        }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });

        elementos.forEach(el => vigia.observe(el));
        // Recién ahora (todo preparado) activamos el estado "escondido" del CSS
        document.documentElement.classList.add('reveal-ready');
    }

    /* =========================================================
       ANIMACIÓN 2 — ENTRADA DEL HERO, TÍTULO LÍNEA POR LÍNEA
       El CSS ya hace la entrada completa (etiqueta → título → texto →
       botón) aunque este código no corra. Acá solo "mejoramos" el título:
       lo partimos en palabras, averiguamos en qué renglón quedó cada una
       y las hacemos subir renglón por renglón.
       Al terminar, el título vuelve a quedar exactamente como estaba.
       ========================================================= */
    const titulo = document.querySelector('.hero-split .hero-title');
    if (titulo && !reduceMotion) {
        // Si el título ya empezó a aparecer con la animación del CSS
        // (porque la página tardó en cargar), no lo tocamos: evitamos un parpadeo.
        const animCSS = titulo.getAnimations ? titulo.getAnimations()[0] : null;
        const yaEmpezo = animCSS && animCSS.currentTime > 350;

        if (!yaEmpezo) {
            const original = titulo.innerHTML; // copia para restaurar al final
            const palabras = [];

            // Recorre el texto (también lo que está dentro de <em>) y envuelve
            // cada palabra en un <span class="hero-palabra">. Los espacios quedan igual.
            const partir = nodo => {
                [...nodo.childNodes].forEach(hijo => {
                    if (hijo.nodeType === Node.TEXT_NODE) {
                        const frag = document.createDocumentFragment();
                        hijo.textContent.split(/(\s+)/).forEach(trozo => {
                            if (!trozo) return;
                            if (/^\s+$/.test(trozo)) {
                                frag.appendChild(document.createTextNode(trozo));
                            } else {
                                const span = document.createElement('span');
                                span.className = 'hero-palabra';
                                span.textContent = trozo;
                                frag.appendChild(span);
                                palabras.push(span);
                            }
                        });
                        hijo.replaceWith(frag);
                    } else if (hijo.nodeType === Node.ELEMENT_NODE) {
                        partir(hijo);
                    }
                });
            };
            partir(titulo);
            titulo.classList.add('hero-title--palabras');

            // Detecta los renglones: si una palabra está más abajo que la
            // anterior, empezó un renglón nuevo. --linea le dice al CSS cuánto esperar.
            let linea = -1;
            let altura = null;
            palabras.forEach(p => {
                const top = p.offsetTop;
                if (altura === null || Math.abs(top - altura) > 4) {
                    linea++;
                    altura = top;
                }
                p.style.setProperty('--linea', linea);
            });

            // Cuando la última palabra terminó de subir, restauramos el título original
            let restaurado = false;
            const restaurar = () => {
                if (restaurado) return; // solo una vez (evento o respaldo, lo que llegue primero)
                restaurado = true;
                titulo.innerHTML = original;
            };
            const ultima = palabras[palabras.length - 1];
            if (ultima) ultima.addEventListener('animationend', restaurar, { once: true });
            setTimeout(restaurar, 4500); // respaldo
        }
    }

    /* =========================================================
       ANIMACIÓN 3 — PARALLAX LEVE EN EL HERO
       Al bajar, las capas del hero se mueven a distinta velocidad,
       como cuando mirás por la ventanilla: lo lejano va más lento.
       - Anillos de fondo: los más "lejanos", se quedan más atrás (30%).
       - Foto: capa intermedia, se queda un poquito atrás (12%; 5% en celu).
       - Texto: se mueve normal, con la página.
       Solo calculamos mientras el hero está en pantalla y una vez por
       cuadro (requestAnimationFrame), para no gastar batería.
       Cada cuadro escribe un transform directo en dos elementos y no
       mide nada (las medidas se toman solo al cambiar el tamaño).
       ========================================================= */
    const hero = document.querySelector('.hero-split');
    if (hero && !reduceMotion && 'IntersectionObserver' in window) {
        const foto = hero.querySelector('.hero-photo-wrap');
        // Capa de anillos que se desliza (la crea el JS: sin JS no existe y
        // el hero conserva los anillos como fondo fijo, como siempre)
        const capaAnillos = document.createElement('div');
        capaAnillos.className = 'hero-anillos';
        capaAnillos.setAttribute('aria-hidden', 'true');
        hero.prepend(capaAnillos);

        let pedido = false;    // ¿ya hay un cálculo esperando el próximo cuadro?
        let enPantalla = true; // ¿el hero se ve?
        let altoHero = hero.offsetHeight;
        let factorFoto = window.innerWidth <= 960 ? 0.05 : 0.12;

        const mover = () => {
            pedido = false;
            const y = Math.min(window.scrollY, altoHero);
            capaAnillos.style.transform = `translate3d(0, ${(y * 0.3).toFixed(1)}px, 0)`;
            if (foto) foto.style.translate = `0 ${(y * factorFoto).toFixed(1)}px`;
        };

        const alMoverse = () => {
            if (!enPantalla || pedido) return;
            pedido = true;
            requestAnimationFrame(mover); // calcula justo antes de que el navegador dibuje
        };

        // El vigía apaga los cálculos cuando el hero ya no se ve
        new IntersectionObserver(([entrada]) => {
            enPantalla = entrada.isIntersecting;
            if (enPantalla) alMoverse();
        }).observe(hero);

        window.addEventListener('scroll', alMoverse, { passive: true });
        window.addEventListener('resize', () => {
            altoHero = hero.offsetHeight;
            factorFoto = window.innerWidth <= 960 ? 0.05 : 0.12;
            alMoverse();
        });
        mover();
        // Recién ahora el CSS pasa los anillos a su capa móvil
        document.documentElement.classList.add('parallax-on');
    }

    /* =========================================================
       PAUSA DE ANIMACIONES QUE NO SE VEN
       La forma orgánica del hero y el fuego del fogón se animan sin
       parar. Cuando salen de la pantalla los pausamos (clase .en-pausa)
       y cuando vuelven siguen desde donde estaban: se ven igual, pero
       el navegador no trabaja de más mientras leés otra sección.
       ========================================================= */
    if ('IntersectionObserver' in window) {
        const vigiaPausa = new IntersectionObserver(entradas => {
            entradas.forEach(e => e.target.classList.toggle('en-pausa', !e.isIntersecting));
        }, { rootMargin: '100px 0px' }); // se reanuda un poquito antes de entrar
        document.querySelectorAll('.hero-split, .fogones').forEach(s => vigiaPausa.observe(s));
    }

    /* =========================================================
       ANIMACIÓN 5 — RESPALDO DE LA TRANSICIÓN ENTRE PÁGINAS
       La transición principal la hace el CSS (View Transitions).
       Solo si el navegador NO la soporta, hacemos un fundido simple:
       al tocar un link interno, la página se desvanece y recién
       después (350 ms) se cambia de página.
       ========================================================= */
    const soportaVT = 'CSSViewTransitionRule' in window;
    if (!soportaVT && !reduceMotion) {
        document.addEventListener('click', e => {
            const a = e.target.closest('a[href]');
            // Dejamos pasar sin tocar: clics con Ctrl/Cmd/Shift (abrir en otra pestaña),
            // links que abren otra pestaña, descargas y links a otros sitios (WhatsApp, Maps...)
            if (!a || e.defaultPrevented || e.button !== 0) return;
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
            if ((a.target && a.target !== '_self') || a.hasAttribute('download')) return;
            const destino = new URL(a.href, location.href);
            if (destino.origin !== location.origin) return;
            // Anclas dentro de la misma página (ej. "Ver mapa"): solo scroll, sin fundido
            if (destino.pathname === location.pathname && destino.hash) return;

            e.preventDefault();
            document.documentElement.classList.add('saliendo');
            setTimeout(() => { location.href = a.href; }, 350);
        });

        // Si volvés con el botón "atrás", el navegador puede mostrar la página
        // guardada tal como quedó (desvanecida): le sacamos la clase para que se vea.
        window.addEventListener('pageshow', () => {
            document.documentElement.classList.remove('saliendo');
        });
    }

    /* --- GALLERY HOVER OVERLAYS (REFUGIO) --- */
    const galleryItemsRefugio = document.querySelectorAll('.gallery-item');
    if (galleryItemsRefugio.length > 0) {
        galleryItemsRefugio.forEach(item => {
            const title = item.getAttribute('data-title');
            const desc = item.getAttribute('data-desc');
            
            if (title && desc) {
                const infoDiv = document.createElement('div');
                infoDiv.className = 'gallery-hover-info';
                
                const titleEl = document.createElement('h4');
                titleEl.textContent = title;
                
                const descEl = document.createElement('p');
                descEl.textContent = desc;
                
                infoDiv.appendChild(titleEl);
                infoDiv.appendChild(descEl);
                
                item.appendChild(infoDiv);
            }

            // En pantallas táctiles no hay hover: un toque abre/cierra la descripción
            item.addEventListener('click', () => {
                const wasOpen = item.classList.contains('is-open');
                galleryItemsRefugio.forEach(i => i.classList.remove('is-open'));
                if (!wasOpen) item.classList.add('is-open');
            });
        });
    }
});
