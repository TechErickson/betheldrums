/* ═══════════════════════════════════════════════════════════
   BETHEL DRUMS — main.js
   ═══════════════════════════════════════════════════════════ */

document.addEventListener('DOMContentLoaded', () => {
  const SETTINGS_KEY = 'bethelSiteSettings';
  const SETTINGS_COLLECTION = 'siteSettings';
  const SETTINGS_DOC_ID = 'default';

  const currentPage = window.location.pathname.split('/').pop() || 'index.html';

  let savedSettings = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}');
  const normalizeUrl = (url) => {
    if (!url) return '';
    if (/^https?:\/\//i.test(url)) return url;
    return `https://${url}`;
  };
  const parseGalleryImages = (raw) => {
    if (!raw) return [];
    if (Array.isArray(raw)) return raw.filter(Boolean);
    return raw
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
  };
  const parseLines = (raw) => {
    if (!raw) return [];
    if (Array.isArray(raw)) return raw.filter(Boolean);
    return raw
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
  };
  const toEmbedUrl = (url) => {
    if (!url) return '';
    const clean = url.trim();
    if (clean.includes('youtube.com/watch?v=')) {
      return clean.replace('watch?v=', 'embed/');
    }
    if (clean.includes('youtu.be/')) {
      const id = clean.split('youtu.be/')[1].split('?')[0];
      return `https://www.youtube.com/embed/${id}`;
    }
    return clean;
  };
  const fileToDataUrl = (file) => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error(`Failed to read ${file.name}`));
    reader.readAsDataURL(file);
  });
  const firebaseApi = window.bethelFirebase || { ready: false, error: 'Firebase is not configured.' };
  const serviceLabel = (service) => (service || '')
    .split('-')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
  const escapeHtml = (value) => String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
  const formatTimestamp = (value, fallbackMs) => {
    const date = value?.toDate ? value.toDate() : (fallbackMs ? new Date(fallbackMs) : null);
    if (!date || Number.isNaN(date.getTime())) return '';
    return date.toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
  };

  const firebaseErrorMap = {
    'auth/invalid-email': 'Please enter a valid email address.',
    'auth/user-not-found': 'No account found with that email.',
    'auth/wrong-password': 'The password is incorrect. Please try again.',
    'auth/network-request-failed': 'Network error. Check your connection and try again.',
    'auth/requires-recent-login': 'Please sign in again to continue.',
    'auth/email-already-in-use': 'That email is already in use. Try another one.',
    'auth/too-many-requests': 'Too many attempts. Please wait a moment and try again.',
    'permission-denied': 'Access denied. Check your Firebase rules or login permissions.',
    'unavailable': 'Firebase is temporarily unavailable. Please try again later.',
    'unauthenticated': 'Please log in and try again.',
    'internal-error': 'A server error occurred. Please try again later.'
  };

  const getFirebaseErrorMessage = (error) => {
    if (!error) return 'Something went wrong. Please try again.';
    const code = typeof error === 'object' ? error.code || '' : '';
    const message = typeof error === 'object' ? error.message || String(error) : String(error);
    if (code && firebaseErrorMap[code]) return firebaseErrorMap[code];
    if (/network-request-failed/i.test(message)) return firebaseErrorMap['auth/network-request-failed'];
    if (/permission-denied/i.test(message)) return firebaseErrorMap['permission-denied'];
    if (/Firebase SDK did not load/i.test(message)) return 'Firebase did not load. Check your internet connection and page scripts.';
    if (/Firebase initialization failed/i.test(message)) return 'Firebase initialization failed. Check your project configuration.';
    return message || 'Something went wrong. Please try again.';
  };

  const showFormError = (text) => {
    const errorEl = document.getElementById('form-error');
    if (!errorEl) return;
    errorEl.textContent = text || '';
    errorEl.style.display = text ? 'block' : 'none';
  };

  const clearFormError = () => showFormError('');

  const setDashboardMessage = (element, message, isError = false) => {
    if (!element) return;
    element.textContent = message || '';
    element.classList.toggle('error', Boolean(message) && isError);
  };

  let syncDashboardSettings = null;

  const getSettingsDocRef = () => {
    if (!firebaseApi.ready || !firebaseApi.db) return null;
    return firebaseApi.db.collection(SETTINGS_COLLECTION).doc(SETTINGS_DOC_ID);
  };

  const loadSiteSettingsFromFirebase = async () => {
    const docRef = getSettingsDocRef();
    if (!docRef) return null;
    try {
      const snapshot = await docRef.get();
      return snapshot.exists ? snapshot.data() : null;
    } catch (error) {
      console.error('Failed to load site settings from Firebase:', error);
      return null;
    }
  };

  const saveSiteSettingsToFirebase = async (settings) => {
    const docRef = getSettingsDocRef();
    if (!docRef) throw new Error('Firebase is not configured.');
    const user = firebaseApi.auth?.currentUser;
    if (!user) throw new Error('Please sign in as admin before saving site settings.');
    if (user.email?.toLowerCase() !== 'admin@bethel.com') {
      throw new Error('Only the admin account can save site settings.');
    }
    await docRef.set({
      ...settings,
      updatedAt: firebase.firestore.FieldValue.serverTimestamp()
    }, { merge: true });
  };

  const mergeSavedSettings = (settings) => {
    if (!settings || typeof settings !== 'object') return;
    savedSettings = { ...savedSettings, ...settings };
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(savedSettings));
    applySiteSettings(savedSettings);
  };

  const applySiteSettings = (settings) => {
    if (settings.email) {
      const normalizedEmail = settings.email.toLowerCase();
      document.querySelectorAll('a[href^="mailto:"]').forEach((a) => {
        a.href = `mailto:${normalizedEmail}`;
        a.textContent = normalizedEmail;
      });
    }
    if (settings.phone) {
      document.querySelectorAll('a[href^="tel:"]').forEach((a) => {
        const tel = settings.phone.replace(/[^\d+]/g, '');
        a.href = `tel:${tel}`;
        a.textContent = settings.phone;
      });
    }
    if (settings.whatsapp) {
      const waNumber = settings.whatsapp.replace(/[^\d]/g, '');
      document.querySelectorAll('.whatsapp-float').forEach((link) => {
        link.href = `https://wa.me/${waNumber}`;
      });
    }

    const facebookAnchor = document.querySelector('.top-socials a[aria-label="Facebook"]');
    const linkedinAnchor = document.querySelector('.top-socials a[aria-label="LinkedIn"]');
    const instagramAnchor = document.querySelector('.top-socials a[aria-label="Instagram"]');
    if (facebookAnchor && settings.facebook) facebookAnchor.href = normalizeUrl(settings.facebook);
    if (linkedinAnchor && settings.linkedin) linkedinAnchor.href = normalizeUrl(settings.linkedin);
    if (instagramAnchor && settings.instagram) instagramAnchor.href = normalizeUrl(settings.instagram);

    if (settings.homeTagline && document.querySelector('.hero-tagline')) {
      document.querySelector('.hero-tagline').textContent = settings.homeTagline;
    }
    const portfolioCta = document.getElementById('portfolioCta');
    if (portfolioCta) {
      const portfolioUrl = normalizeUrl(settings.portfolioLink || '');
      portfolioCta.href = portfolioUrl || '#';
      portfolioCta.setAttribute('aria-disabled', portfolioUrl ? 'false' : 'true');
    }
    if (settings.aboutText && document.querySelector('.about-text p')) {
      document.querySelector('.about-text p').textContent = settings.aboutText;
    }

    const aboutGallery = document.querySelector('.gallery-grid');
    const galleryImages = parseGalleryImages(settings.galleryImages);
    const uploadedGalleryImages = parseGalleryImages(settings.galleryUploads);
    const combinedGallery = [...galleryImages, ...uploadedGalleryImages];
    if (aboutGallery && combinedGallery.length) {
      aboutGallery.innerHTML = combinedGallery.map((url, idx) => `
        <img src="${url}" alt="Bethel Drums gallery image ${idx + 1}" />
      `).join('');
    }

    const aboutVideoGrid = document.querySelector('.video-grid');
    const aboutVideos = parseLines(settings.aboutVideos);
    const aboutUploadedVideos = parseLines(settings.aboutVideoUploads);
    const combinedVideos = [...aboutVideos, ...aboutUploadedVideos];
    if (aboutVideoGrid && combinedVideos.length) {
      aboutVideoGrid.innerHTML = combinedVideos.map((url, idx) => {
        const embedUrl = toEmbedUrl(url);
        const isMp4 = /\.(mp4|webm|ogg)(\?.*)?$/i.test(embedUrl) || /^data:video\//i.test(embedUrl);
        if (isMp4) {
          return `<video controls preload="metadata"><source src="${embedUrl}" />Your browser does not support video playback.</video>`;
        }
        return `<iframe src="${embedUrl}" title="Bethel Drums video ${idx + 1}" loading="lazy" allowfullscreen></iframe>`;
      }).join('');
    }
  };

  applySiteSettings(savedSettings);

  if (firebaseApi.ready && firebaseApi.db) {
    loadSiteSettingsFromFirebase().then((firebaseSettings) => {
      if (firebaseSettings) mergeSavedSettings(firebaseSettings);
    });
  }

  const portfolioCta = document.getElementById('portfolioCta');
  if (portfolioCta) {
    portfolioCta.addEventListener('click', (event) => {
      if (portfolioCta.getAttribute('aria-disabled') === 'true') {
        event.preventDefault();
      }
    });
  }
  window.addEventListener('storage', (event) => {
    if (event.key !== SETTINGS_KEY) return;
    const latestSettings = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}');
    applySiteSettings(latestSettings);
  });

  /* ── NAVBAR SCROLL ─────────────────────────────────── */
  const navbar = document.getElementById('navbar');
  if (navbar) {
    const onScroll = () => {
      navbar.classList.toggle('scrolled', window.scrollY > 30);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  /* ── HAMBURGER MENU ────────────────────────────────── */
  const hamburger = document.getElementById('hamburger');
  const navLinks  = document.getElementById('navLinks');
  if (hamburger && navLinks) {
    hamburger.addEventListener('click', () => {
      hamburger.classList.toggle('open');
      navLinks.classList.toggle('open');
    });
    // Close on nav link click
    navLinks.querySelectorAll('a').forEach(a => {
      a.addEventListener('click', () => {
        hamburger.classList.remove('open');
        navLinks.classList.remove('open');
      });
    });
  }

  /* ── MOBILE DROPDOWN TOGGLE ────────────────────────── */
  document.querySelectorAll('.dropdown > .nav-link').forEach(link => {
    link.addEventListener('click', (e) => {
      if (window.innerWidth <= 768) {
        e.preventDefault();
        link.closest('.dropdown').classList.toggle('open');
      }
    });
  });

  /* ── SCROLL REVEAL ─────────────────────────────────── */
  const reveals = document.querySelectorAll(
    '.highlight-card, .value-card, .about-story-grid, .service-section, .section-header, .svc-pill'
  );
  reveals.forEach(el => el.classList.add('reveal'));

  const revealObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry, i) => {
      if (entry.isIntersecting) {
        // Stagger children of grid containers
        setTimeout(() => {
          entry.target.classList.add('visible');
        }, 80);
        revealObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });

  reveals.forEach(el => revealObserver.observe(el));

  /* ── STAGGER GRID CHILDREN ─────────────────────────── */
  ['highlight-grid', 'values-grid', 'services-row'].forEach(cls => {
    const grid = document.querySelector('.' + cls);
    if (!grid) return;
    Array.from(grid.children).forEach((child, i) => {
      child.style.transitionDelay = `${i * 0.08}s`;
    });
  });

  /* ── SERVICE RADIO — PRE-SELECT FROM URL PARAM ──────── */
  const urlParams = new URLSearchParams(window.location.search);
  const preService = urlParams.get('service');
  if (preService) {
    const radio = document.querySelector(`input[name="service"][value="${preService}"]`);
    if (radio) {
      radio.checked = true;
      radio.closest('.service-radio-card')
           ?.querySelector('.radio-content')
           ?.classList.add('selected');
    }
  }

  /* ── BOOKING FORM SUBMISSION ───────────────────────── */
  const bookingForm = document.getElementById('bookingForm');
  if (bookingForm) {
    bookingForm.addEventListener('submit', async (e) => {
      e.preventDefault();

      // Clear previous errors
      document.querySelectorAll('.field-error').forEach(el => {
        el.textContent = '';
        el.classList.remove('visible');
      });
      clearFormError();

      // Validate
      let valid = true;
      const required = ['fullname', 'contact', 'email', 'location'];
      required.forEach(field => {
        const input = document.getElementById(field);
        const errEl = document.getElementById(`err-${field}`);
        if (!input || !input.value.trim()) {
          if (errEl) {
            errEl.textContent = 'This field is required.';
            errEl.classList.add('visible');
          }
          valid = false;
        }
        // Email format
        if (field === 'email' && input?.value) {
          const emailRx = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
          if (!emailRx.test(input.value)) {
            if (errEl) {
              errEl.textContent = 'Please enter a valid email address.';
              errEl.classList.add('visible');
            }
            valid = false;
          }
        }
      });

      // Service required
      const serviceRadios = document.querySelectorAll('input[name="service"]');
      const serviceChecked = [...serviceRadios].some(r => r.checked);
      if (!serviceChecked) {
        const errService = document.getElementById('err-service');
        if (errService) {
          errService.textContent = 'Please select a service.';
          errService.classList.add('visible');
        }
        valid = false;
      }

      if (!valid) return;

      // Submit
      const submitBtn  = document.getElementById('submitBtn');
      const btnText    = submitBtn?.querySelector('.btn-text');
      const btnLoader  = submitBtn?.querySelector('.btn-loader');
      if (submitBtn)  submitBtn.disabled = true;
      if (btnText)    btnText.style.display = 'none';
      if (btnLoader)  btnLoader.style.display = 'inline';

      try {
        const formData = new FormData(bookingForm);
        if (!firebaseApi.ready || !firebaseApi.db) {
          throw new Error(firebaseApi.error || 'Firebase is not configured.');
        }

        const bookingPayload = {
          fullname: formData.get('fullname') || '',
          contact: formData.get('contact') || '',
          email: formData.get('email') || '',
          service: formData.get('service') || '',
          event_date: formData.get('event_date') || '',
          guests: Number(formData.get('guests') || 0),
          location: formData.get('location') || '',
          message: formData.get('message') || '',
          status: 'new',
          createdAtMs: Date.now(),
          createdAt: firebase.firestore.FieldValue.serverTimestamp()
        };
        await firebaseApi.db.collection('bookings').add(bookingPayload);

        if (btnText) btnText.textContent = 'Booking Successful';
        if (btnLoader) btnLoader.style.display = 'none';

        bookingForm.style.display = 'none';
        const successEl = document.getElementById('form-success');
        if (successEl) successEl.style.display = 'block';
        window.scrollTo({ top: successEl?.offsetTop - 100 || 0, behavior: 'smooth' });
      } catch (err) {
        console.error(err);
        showFormError(getFirebaseErrorMessage(err));
        if (submitBtn) submitBtn.disabled = false;
        if (btnText) btnText.style.display = 'inline';
        if (btnLoader) btnLoader.style.display = 'none';
      }
    });
  }

  /* ── SMOOTH ANCHOR SCROLL ──────────────────────────── */
  document.querySelectorAll('a[href*="#"]').forEach(anchor => {
    anchor.addEventListener('click', (e) => {
      const href = anchor.getAttribute('href');
      if (href.startsWith('#') || (href.includes(window.location.pathname) && href.includes('#'))) {
        const hash = '#' + href.split('#')[1];
        const target = document.querySelector(hash);
        if (target) {
          e.preventDefault();
          const offset = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--nav-h')) + 60;
          window.scrollTo({
            top: target.offsetTop - offset,
            behavior: 'smooth'
          });
        }
      }
    });
  });

  /* ── CURSOR TRAIL (desktop only) ───────────────────── */
  if (window.innerWidth > 768) {
    let lastX = 0, lastY = 0;
    let dots = [];
    const MAX_DOTS = 6;

    document.addEventListener('mousemove', (e) => {
      if (Math.abs(e.clientX - lastX) < 8 && Math.abs(e.clientY - lastY) < 8) return;
      lastX = e.clientX; lastY = e.clientY;

      const dot = document.createElement('div');
      dot.style.cssText = `
        position: fixed;
        left: ${e.clientX}px;
        top: ${e.clientY}px;
        width: 6px;
        height: 6px;
        background: rgba(245,168,0,0.5);
        border-radius: 50%;
        pointer-events: none;
        z-index: 9999;
        transform: translate(-50%, -50%);
        transition: opacity 0.6s ease, transform 0.6s ease;
      `;
      document.body.appendChild(dot);
      dots.push(dot);

      if (dots.length > MAX_DOTS) {
        const old = dots.shift();
        old?.remove();
      }

      requestAnimationFrame(() => {
        dot.style.opacity = '0';
        dot.style.transform = 'translate(-50%, -50%) scale(0)';
      });
      setTimeout(() => dot.remove(), 600);
    });
  }

  /* ── ACTIVE NAV LINK ───────────────────────────────── */
  document.querySelectorAll('.nav-link:not(.btn-gold)').forEach(link => {
    const href = link.getAttribute('href');
    if (href && href !== '#' && currentPage.includes(href.replace('.html', ''))) {
      link.classList.add('active');
    }
  });

  /* ── HERO SLIDESHOW ─────────────────────────────────── */
  const slides = document.querySelectorAll('.hero-slideshow .slide');
  if (slides.length > 1) {
    let index = 0;
    setInterval(() => {
      slides[index].classList.remove('active');
      index = (index + 1) % slides.length;
      slides[index].classList.add('active');
    }, 3500);
  }

  /* ── DASHBOARD SETTINGS + BOOKINGS ──────────────────── */
  const dashboardLoginCard = document.getElementById('dashboardLoginCard');
  const dashboardApp = document.getElementById('dashboardApp');
  const dashboardLoginForm = document.getElementById('dashboardLoginForm');
  const dashboardLoginEmail = document.getElementById('dashboardLoginEmail');
  const dashboardLoginPassword = document.getElementById('dashboardLoginPassword');
  const dashboardLoginMsg = document.getElementById('dashboard-login-msg');
  const dashboardLogoutBtn = document.getElementById('dashboardLogoutBtn');
  const dashboardAccountForm = document.getElementById('dashboardAccountForm');
  const dashboardAccountEmail = document.getElementById('dashboardAccountEmail');
  const dashboardCurrentPassword = document.getElementById('dashboardCurrentPassword');
  const dashboardNewPassword = document.getElementById('dashboardNewPassword');
  const dashboardConfirmPassword = document.getElementById('dashboardConfirmPassword');
  const dashboardAccountMsg = document.getElementById('dashboard-account-msg');
  const bookingsTableBody = document.querySelector('#bookingsTable tbody');
  let unsubscribeBookings = null;

  const renderBookings = (bookings) => {
    if (!bookingsTableBody) return;
    bookingsTableBody.innerHTML = bookings.length
      ? bookings.map((booking) => `
          <tr data-booking-id="${escapeHtml(booking.id)}">
            <td>${escapeHtml(booking.fullname)}</td>
            <td>${escapeHtml(booking.contact)}</td>
            <td><a href="mailto:${escapeHtml(booking.email)}">${escapeHtml(booking.email)}</a></td>
            <td>${escapeHtml(serviceLabel(booking.service))}</td>
            <td>${escapeHtml(booking.event_date)}</td>
            <td>${escapeHtml(booking.location)}</td>
            <td>${escapeHtml(formatTimestamp(booking.createdAt, booking.createdAtMs))}</td>
            <td>
              <select class="booking-status-select" aria-label="Booking status">
                ${['new', 'contacted', 'confirmed', 'completed', 'cancelled'].map((status) => `
                  <option value="${status}" ${booking.status === status ? 'selected' : ''}>${serviceLabel(status)}</option>
                `).join('')}
              </select>
            </td>
            <td>
              <button type="button" class="btn btn-ghost btn-small booking-delete-btn">Delete</button>
            </td>
          </tr>
        `).join('')
      : '<tr><td colspan="9">No bookings yet.</td></tr>';
  };
  const loadBookings = () => {
    if (!bookingsTableBody || !firebaseApi.ready || !firebaseApi.db) return;
    if (unsubscribeBookings) unsubscribeBookings();
    bookingsTableBody.innerHTML = '<tr><td colspan="9">Loading bookings...</td></tr>';
    unsubscribeBookings = firebaseApi.db.collection('bookings')
      .orderBy('createdAtMs', 'desc')
      .onSnapshot((snapshot) => {
        const bookings = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
        renderBookings(bookings);
      }, (error) => {
        console.error(error);
        const message = getFirebaseErrorMessage(error);
        bookingsTableBody.innerHTML = `<tr><td colspan="9">${escapeHtml(message)}</td></tr>`;
      });
  };
  const showDashboardApp = (user) => {
    if (dashboardLoginCard) dashboardLoginCard.style.display = 'none';
    if (dashboardApp) dashboardApp.style.display = 'grid';
    if (dashboardAccountEmail) dashboardAccountEmail.value = user?.email || '';
    loadBookings();
    if (typeof syncDashboardSettings === 'function') syncDashboardSettings();
  };
  const showDashboardLogin = (message = '') => {
    if (unsubscribeBookings) {
      unsubscribeBookings();
      unsubscribeBookings = null;
    }
    if (dashboardLoginCard) dashboardLoginCard.style.display = 'block';
    if (dashboardApp) dashboardApp.style.display = 'none';
    if (dashboardLoginMsg) dashboardLoginMsg.textContent = message;
  };

  if (currentPage === 'dashboard.html') {
    if (!firebaseApi.ready || !firebaseApi.auth) {
      showDashboardLogin(firebaseApi.error || 'Firebase is not configured.');
    } else {
      firebaseApi.auth.onAuthStateChanged((user) => {
        if (user) {
          showDashboardApp(user);
        } else {
          showDashboardLogin();
        }
      });
    }
  }

  if (dashboardLoginForm) {
    dashboardLoginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = dashboardLoginEmail?.value.trim().toLowerCase();
      const password = dashboardLoginPassword?.value || '';
      if (!firebaseApi.ready || !firebaseApi.auth) {
        if (dashboardLoginMsg) dashboardLoginMsg.textContent = firebaseApi.error || 'Firebase is not configured.';
        return;
      }
      try {
        await firebaseApi.auth.signInWithEmailAndPassword(email, password);
        if (dashboardLoginMsg) dashboardLoginMsg.textContent = '';
      } catch (error) {
        if (dashboardLoginMsg) setDashboardMessage(dashboardLoginMsg, getFirebaseErrorMessage(error), true);
      }
    });
  }

  if (dashboardLogoutBtn) {
    dashboardLogoutBtn.addEventListener('click', async () => {
      if (firebaseApi.auth) await firebaseApi.auth.signOut();
    });
  }

  if (dashboardAccountForm) {
    dashboardAccountForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const user = firebaseApi.auth?.currentUser;
      const current = dashboardCurrentPassword?.value || '';
      const next = dashboardNewPassword?.value || '';
      const confirm = dashboardConfirmPassword?.value || '';
      const nextEmail = dashboardAccountEmail?.value.trim().toLowerCase() || user?.email || '';

      if (!user || !user.email) {
        if (dashboardAccountMsg) dashboardAccountMsg.textContent = 'You must be logged in to update credentials.';
        return;
      }
      if (!current) {
        if (dashboardAccountMsg) dashboardAccountMsg.textContent = 'Enter your current password.';
        return;
      }
      if (next && next.length < 6) {
        if (dashboardAccountMsg) dashboardAccountMsg.textContent = 'New password must be at least 6 characters.';
        return;
      }
      if (next || confirm) {
        if (next !== confirm) {
          if (dashboardAccountMsg) dashboardAccountMsg.textContent = 'New password and confirm password do not match.';
          return;
        }
      }

      try {
        const credential = firebase.auth.EmailAuthProvider.credential(user.email, current);
        await user.reauthenticateWithCredential(credential);
        if (nextEmail && nextEmail !== user.email) await user.updateEmail(nextEmail);
        if (next) await user.updatePassword(next);
        if (dashboardCurrentPassword) dashboardCurrentPassword.value = '';
        if (dashboardNewPassword) dashboardNewPassword.value = '';
        if (dashboardConfirmPassword) dashboardConfirmPassword.value = '';
        if (dashboardAccountMsg) dashboardAccountMsg.textContent = 'Dashboard login credentials updated.';
      } catch (error) {
        if (dashboardAccountMsg) setDashboardMessage(dashboardAccountMsg, getFirebaseErrorMessage(error), true);
      }
    });
  }

  if (bookingsTableBody) {
    bookingsTableBody.addEventListener('change', async (event) => {
      const select = event.target.closest('.booking-status-select');
      if (!select || !firebaseApi.db) return;
      const row = select.closest('tr[data-booking-id]');
      const bookingId = row?.dataset.bookingId;
      if (!bookingId) return;

      try {
        await firebaseApi.db.collection('bookings').doc(bookingId).update({
          status: select.value,
          updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        });
      } catch (error) {
        alert(getFirebaseErrorMessage(error));
      }
    });

    bookingsTableBody.addEventListener('click', async (event) => {
      const button = event.target.closest('.booking-delete-btn');
      if (!button || !firebaseApi.db) return;
      const row = button.closest('tr[data-booking-id]');
      const bookingId = row?.dataset.bookingId;
      if (!bookingId || !confirm('Delete this booking?')) return;

      try {
        await firebaseApi.db.collection('bookings').doc(bookingId).delete();
      } catch (error) {
        alert(getFirebaseErrorMessage(error));
      }
    });
  }

  const dashboardSettingsForm = document.getElementById('dashboardSettingsForm');

  if (dashboardSettingsForm) {
    const sitePhone = document.getElementById('sitePhone');
    const siteWhatsapp = document.getElementById('siteWhatsapp');
    const siteEmail = document.getElementById('siteEmail');
    const facebookLink = document.getElementById('facebookLink');
    const linkedinLink = document.getElementById('linkedinLink');
    const instagramLink = document.getElementById('instagramLink');
    const homeTagline = document.getElementById('homeTagline');
    const portfolioLink = document.getElementById('portfolioLink');
    const aboutText = document.getElementById('aboutText');
    const aboutVideosField = document.getElementById('aboutVideos');
    const aboutVideoUploadFiles = document.getElementById('aboutVideoUploadFiles');
    const videoUploadInfo = document.getElementById('video-upload-info');
    const clearVideoUploads = document.getElementById('clearVideoUploads');
    const galleryImagesField = document.getElementById('galleryImages');
    const galleryUploadFiles = document.getElementById('galleryUploadFiles');
    const galleryUploadInfo = document.getElementById('gallery-upload-info');
    const clearGalleryUploads = document.getElementById('clearGalleryUploads');
    const saveMsg = document.getElementById('dashboard-save-msg');
    let storedGalleryUploads = parseGalleryImages(savedSettings.galleryUploads);
    let storedVideoUploads = parseLines(savedSettings.aboutVideoUploads);

    const renderUploadInfo = () => {
      if (!galleryUploadInfo) return;
      galleryUploadInfo.textContent = storedGalleryUploads.length
        ? `${storedGalleryUploads.length} uploaded gallery image(s) saved.`
        : 'No uploaded gallery images saved yet.';
    };
    const renderVideoUploadInfo = () => {
      if (!videoUploadInfo) return;
      videoUploadInfo.textContent = storedVideoUploads.length
        ? `${storedVideoUploads.length} uploaded video(s) saved.`
        : 'No uploaded videos saved yet.';
    };

    const populateDashboardSettingsForm = (settings) => {
      if (sitePhone) sitePhone.value = settings.phone || '+254 700 000 000';
      if (siteWhatsapp) siteWhatsapp.value = settings.whatsapp || '254700000000';
      if (siteEmail) siteEmail.value = settings.email || 'betheldrums01@gmail.com';
      if (facebookLink) facebookLink.value = settings.facebook || 'https://facebook.com';
      if (linkedinLink) linkedinLink.value = settings.linkedin || 'https://linkedin.com';
      if (instagramLink) instagramLink.value = settings.instagram || 'https://instagram.com/bethel.drums';
      if (homeTagline) homeTagline.value = settings.homeTagline || '';
      if (portfolioLink) portfolioLink.value = settings.portfolioLink || '';
      if (aboutText) aboutText.value = settings.aboutText || '';
      if (aboutVideosField) aboutVideosField.value = parseLines(settings.aboutVideos).join('\n');
      if (galleryImagesField) {
        galleryImagesField.value = parseGalleryImages(settings.galleryImages).join('\n');
      }
    };

    syncDashboardSettings = async () => {
      if (!firebaseApi.ready || !firebaseApi.db) return;
      const firebaseSettings = await loadSiteSettingsFromFirebase();
      if (!firebaseSettings) return;
      savedSettings = { ...savedSettings, ...firebaseSettings };
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(savedSettings));
      storedGalleryUploads = parseGalleryImages(savedSettings.galleryUploads);
      storedVideoUploads = parseLines(savedSettings.aboutVideoUploads);
      populateDashboardSettingsForm(savedSettings);
      renderUploadInfo();
      renderVideoUploadInfo();
    };

    populateDashboardSettingsForm(savedSettings);
    if (siteWhatsapp) siteWhatsapp.value = savedSettings.whatsapp || '254700000000';
    if (siteEmail) siteEmail.value = savedSettings.email || 'betheldrums01@gmail.com';
    if (facebookLink) facebookLink.value = savedSettings.facebook || 'https://facebook.com';
    if (linkedinLink) linkedinLink.value = savedSettings.linkedin || 'https://linkedin.com';
    if (instagramLink) instagramLink.value = savedSettings.instagram || 'https://instagram.com/bethel.drums';
    if (homeTagline) homeTagline.value = savedSettings.homeTagline || '';
    if (portfolioLink) portfolioLink.value = savedSettings.portfolioLink || '';
    if (aboutText) aboutText.value = savedSettings.aboutText || '';
    if (aboutVideosField) aboutVideosField.value = parseLines(savedSettings.aboutVideos).join('\n');
    if (galleryImagesField) {
      galleryImagesField.value = parseGalleryImages(savedSettings.galleryImages).join('\n');
    }
    renderUploadInfo();
    renderVideoUploadInfo();
    syncDashboardSettings();

    if (clearGalleryUploads) {
      clearGalleryUploads.addEventListener('click', () => {
        storedGalleryUploads = [];
        if (galleryUploadFiles) galleryUploadFiles.value = '';
        renderUploadInfo();
        if (saveMsg) saveMsg.textContent = 'Uploaded gallery images cleared. Click Save to apply.';
      });
    }
    if (clearVideoUploads) {
      clearVideoUploads.addEventListener('click', () => {
        storedVideoUploads = [];
        if (aboutVideoUploadFiles) aboutVideoUploadFiles.value = '';
        renderVideoUploadInfo();
        if (saveMsg) saveMsg.textContent = 'Uploaded videos cleared. Click Save to apply.';
      });
    }

    dashboardSettingsForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      let newUploadedFiles = [];
      const files = Array.from(galleryUploadFiles?.files || []);
      if (files.length) {
        const imageFiles = files.filter((file) => /image\/(png|jpeg)/.test(file.type));
        newUploadedFiles = await Promise.all(imageFiles.map(fileToDataUrl));
      }
      let newUploadedVideos = [];
      const videoFiles = Array.from(aboutVideoUploadFiles?.files || []);
      if (videoFiles.length) {
        const mp4Files = videoFiles.filter((file) => /video\/mp4/.test(file.type) || /\.mp4$/i.test(file.name));
        newUploadedVideos = await Promise.all(mp4Files.map(fileToDataUrl));
      }

      const payload = {
        phone: sitePhone?.value.trim() || '',
        whatsapp: siteWhatsapp?.value.trim() || '',
        email: siteEmail?.value.trim().toLowerCase() || '',
        facebook: facebookLink?.value.trim() || '',
        linkedin: linkedinLink?.value.trim() || '',
        instagram: instagramLink?.value.trim() || '',
        homeTagline: homeTagline?.value.trim() || '',
        portfolioLink: portfolioLink?.value.trim() || '',
        aboutText: aboutText?.value.trim() || '',
        aboutVideos: parseLines(aboutVideosField?.value || ''),
        aboutVideoUploads: [...storedVideoUploads, ...newUploadedVideos],
        galleryImages: parseGalleryImages(galleryImagesField?.value || ''),
        galleryUploads: [...storedGalleryUploads, ...newUploadedFiles]
      };
      try {
        if (firebaseApi.ready && firebaseApi.db) {
          await saveSiteSettingsToFirebase(payload);
          if (saveMsg) setDashboardMessage(saveMsg, 'Saved to Firebase. Open Home or About page to confirm updates.');
        } else {
          if (saveMsg) setDashboardMessage(saveMsg, 'Saved locally; Firebase unavailable.', false);
        }
      } catch (error) {
        if (saveMsg) setDashboardMessage(saveMsg, getFirebaseErrorMessage(error), true);
        console.error('Site settings save failed:', error);
      }

      localStorage.setItem(SETTINGS_KEY, JSON.stringify(payload));
      savedSettings = payload;
      applySiteSettings(savedSettings);
      storedGalleryUploads = payload.galleryUploads;
      storedVideoUploads = payload.aboutVideoUploads;
      if (galleryUploadFiles) galleryUploadFiles.value = '';
      if (aboutVideoUploadFiles) aboutVideoUploadFiles.value = '';
      renderUploadInfo();
      renderVideoUploadInfo();
    });
  }

  console.log('%cBETHEL DRUMS 🥁', 'color:#F5A800;font-size:20px;font-weight:bold;');
  console.log('%cBeat. Create. Inspire.', 'color:#888;font-size:14px;');
});
