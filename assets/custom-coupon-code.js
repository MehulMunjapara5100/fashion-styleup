if (!customElements.get('custom-coupon-code')) {
  class CustomCouponCode extends HTMLElement {
    #activeFetch = null;

    connectedCallback() {
      this._input    = this.querySelector('[data-coupon-input]');
      this._applyBtn = this.querySelector('[data-coupon-apply]');
      this._tagList  = this.querySelector('[data-coupon-tags]');
      this._message  = this.querySelector('[data-coupon-message]');
      this._spinner  = this.querySelector('[data-coupon-spinner]');
      this._sectionId = document.querySelector('cart-drawer')?.dataset?.id || '';

      this._applyBtn.addEventListener('click', (e) => this._applyDiscount(e));
      this._input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); this._applyDiscount(e); }
      });
      this.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-remove-code]');
        if (btn) this._removeDiscount(btn.dataset.removeCode);
      });
    }

    async _cartUpdate(codes, signal) {
      const body = { discount: codes.join(',') };
      if (this._sectionId) body.sections = [this._sectionId];
      const res = await fetch('/cart/update.js', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(body),
        signal,
      });
      if (!res.ok) throw new Error('cart_update_failed');
      return res.json();
    }

    async _applyDiscount(event) {
      event.preventDefault();
      event.stopPropagation();

      const rawCode = (this._input.value || '').trim().toUpperCase();
      if (!rawCode) { this._showMessage('Please enter a discount code.', true); return; }

      const existingCodes = this._readCodesFromDOM();
      if (existingCodes.map(c => c.toUpperCase()).includes(rawCode)) {
        this._showMessage(`"${rawCode}" is already applied.`, true);
        return;
      }

      this._setLoading(true);
      this._showMessage('');

      if (this.#activeFetch) this.#activeFetch.abort();
      const ac = new AbortController();
      this.#activeFetch = ac;

      try {
        const data = await this._cartUpdate([...existingCodes, rawCode], ac.signal);
        const codeEntry = (data.discount_codes || []).find(d => d.code.toUpperCase() === rawCode);

        // Explicitly invalid
        if (codeEntry?.applicable === false) {
          await this._cartUpdate(existingCodes, ac.signal);
          this._input.value = '';
          this._showMessage(`"${rawCode}" is not a valid discount code.`, true);
          return;
        }

        // Not recognised by Shopify at all
        if (!codeEntry) {
          await this._cartUpdate(existingCodes, ac.signal);
          this._input.value = '';
          this._showMessage(`"${rawCode}" is not a valid discount code.`, true);
          return;
        }

        // Valid — shipping-only discount or regular cart discount
        const msg = this._hasCartEffect(data, rawCode)
          ? `"${rawCode}" applied successfully!`
          : `"${rawCode}" applied! Shipping discount reflects at checkout.`;

        this._input.value = '';
        this._syncTagsWithCart(data);
        this._injectTag(rawCode);
        this._showMessage(msg);
        this._refreshDOM(data);

      } catch (err) {
        if (err.name !== 'AbortError') this._showMessage('Something went wrong. Please try again.', true);
      } finally {
        this.#activeFetch = null;
        this._setLoading(false);
      }
    }

    async _removeDiscount(code) {
      if (!code) return;
      this._setLoading(true);
      this._showMessage('');

      if (this.#activeFetch) this.#activeFetch.abort();
      const ac = new AbortController();
      this.#activeFetch = ac;

      try {
        const remaining = this._readCodesFromDOM().filter(c => c.toUpperCase() !== code.toUpperCase());
        const data = await this._cartUpdate(remaining, ac.signal);
        this._syncTagsWithCart(data);
        this._showMessage(`"${code}" removed.`);
        this._refreshDOM(data);
      } catch (err) {
        if (err.name !== 'AbortError') this._showMessage('Could not remove discount. Please try again.', true);
      } finally {
        this.#activeFetch = null;
        this._setLoading(false);
      }
    }

    _readCodesFromDOM() {
      return Array.from(this.querySelectorAll('[data-tag-code]')).map(el => el.dataset.tagCode);
    }

    _injectTag(code) {
      if (!this._tagList || this.querySelector(`[data-tag-code="${CSS.escape(code)}"]`)) return;
      const tag = document.createElement('div');
      tag.className = 'ccc-tag';
      tag.setAttribute('role', 'listitem');
      tag.dataset.tagCode = code;
      tag.innerHTML = `
        <span class="ccc-tag__icon" aria-hidden="true">
          <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/></svg>
        </span>
        <span class="ccc-tag__code">${this._escape(code)}</span>
        <button class="ccc-tag__remove" type="button" aria-label="Remove ${this._escape(code)}" data-remove-code="${this._escape(code)}">
          <svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
        </button>`;
      this._tagList.appendChild(tag);
      this._toggleTagContainer();
    }

    _syncTagsWithCart(data) {
      const codes = data.discount_codes || [];
      this.querySelectorAll('[data-tag-code]').forEach(el => {
        const entry = codes.find(d => d.code?.toUpperCase() === el.dataset.tagCode?.toUpperCase());
        if (!entry || entry.applicable === false) el.remove();
      });
      this._toggleTagContainer();
    }

    _toggleTagContainer() {
      const container = this.querySelector('[data-coupon-tag-container]');
      if (container) container.classList.toggle('ccc-tags-container--visible', this._tagList.children.length > 0);
    }

    _hasCartEffect(cart, code) {
      const upper = code.toUpperCase();
      return (cart.cart_level_discount_applications || []).some(a => (a.title || '').toUpperCase() === upper)
        || (cart.items || []).some(item =>
            (item.line_level_discount_allocations || []).some(
              alloc => (alloc.discount_application?.title || '').toUpperCase() === upper
            )
          );
    }

    _refreshDOM(data) {
      const html = data.sections?.[this._sectionId];
      const parse = (rawHtml) => {
        const doc = new DOMParser().parseFromString(rawHtml, 'text/html');
        ['cart-drawer-items', '.cart-drawer__footer'].forEach(sel => {
          const fresh = doc.querySelector(sel);
          const current = document.querySelector(sel);
          if (fresh && current) current.replaceWith(fresh);
        });
      };

      if (html) {
        parse(html);
      } else {
        fetch(`${window.Shopify?.routes?.cart_url || '/cart'}?section_id=cart-drawer`)
          .then(r => r.ok ? r.text() : null)
          .then(t => { if (t) parse(t); })
          .catch(() => {});
      }
    }

    _setLoading(state) {
      this._applyBtn.disabled = state;
      this._applyBtn.setAttribute('aria-busy', String(state));
      if (this._spinner) this._spinner.classList.toggle('ccc-spinner--visible', state);
    }

    _showMessage(text, isError = false) {
      if (!this._message) return;
      if (!text) { this._message.setAttribute('hidden', ''); return; }
      this._message.textContent = text;
      this._message.className = 'ccc-message ' + (isError ? 'ccc-message--error' : 'ccc-message--success');
      this._message.removeAttribute('hidden');
      clearTimeout(this._msgTimer);
      this._msgTimer = setTimeout(() => {
        this._message.setAttribute('hidden', '');
        this._message.textContent = '';
      }, 4000);
    }

    _escape(str) {
      return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }
  }

  customElements.define('custom-coupon-code', CustomCouponCode);
}
