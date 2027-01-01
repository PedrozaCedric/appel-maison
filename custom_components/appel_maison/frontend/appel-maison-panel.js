// node_modules/@lit/reactive-element/css-tag.js
var e = globalThis, t = e.ShadowRoot && (e.ShadyCSS === void 0 || e.ShadyCSS.nativeShadow) && "adoptedStyleSheets" in Document.prototype && "replace" in CSSStyleSheet.prototype, n = Symbol(), r = /* @__PURE__ */ new WeakMap(), i = class {
	constructor(e, t, r) {
		if (this._$cssResult$ = !0, r !== n) throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");
		this.cssText = e, this.t = t;
	}
	get styleSheet() {
		let e = this.o, n = this.t;
		if (t && e === void 0) {
			let t = n !== void 0 && n.length === 1;
			t && (e = r.get(n)), e === void 0 && ((this.o = e = new CSSStyleSheet()).replaceSync(this.cssText), t && r.set(n, e));
		}
		return e;
	}
	toString() {
		return this.cssText;
	}
}, a = (e) => new i(typeof e == "string" ? e : e + "", void 0, n), o = (e, ...t) => new i(e.length === 1 ? e[0] : t.reduce((t, n, r) => t + ((e) => {
	if (!0 === e._$cssResult$) return e.cssText;
	if (typeof e == "number") return e;
	throw Error("Value passed to 'css' function must be a 'css' function result: " + e + ". Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.");
})(n) + e[r + 1], e[0]), e, n), s = (n, r) => {
	if (t) n.adoptedStyleSheets = r.map((e) => e instanceof CSSStyleSheet ? e : e.styleSheet);
	else for (let t of r) {
		let r = document.createElement("style"), i = e.litNonce;
		i !== void 0 && r.setAttribute("nonce", i), r.textContent = t.cssText, n.appendChild(r);
	}
}, c = t ? (e) => e : (e) => e instanceof CSSStyleSheet ? ((e) => {
	let t = "";
	for (let n of e.cssRules) t += n.cssText;
	return a(t);
})(e) : e, { is: l, defineProperty: u, getOwnPropertyDescriptor: d, getOwnPropertyNames: f, getOwnPropertySymbols: p, getPrototypeOf: m } = Object, h = globalThis, ee = h.trustedTypes, te = ee ? ee.emptyScript : "", ne = h.reactiveElementPolyfillSupport, g = (e, t) => e, re = {
	toAttribute(e, t) {
		switch (t) {
			case Boolean:
				e = e ? te : null;
				break;
			case Object:
			case Array: e = e == null ? e : JSON.stringify(e);
		}
		return e;
	},
	fromAttribute(e, t) {
		let n = e;
		switch (t) {
			case Boolean:
				n = e !== null;
				break;
			case Number:
				n = e === null ? null : Number(e);
				break;
			case Object:
			case Array: try {
				n = JSON.parse(e);
			} catch {
				n = null;
			}
		}
		return n;
	}
}, ie = (e, t) => !l(e, t), ae = {
	attribute: !0,
	type: String,
	converter: re,
	reflect: !1,
	useDefault: !1,
	hasChanged: ie
};
Symbol.metadata ??= Symbol("metadata"), h.litPropertyMetadata ??= /* @__PURE__ */ new WeakMap();
var _ = class extends HTMLElement {
	static addInitializer(e) {
		this._$Ei(), (this.l ??= []).push(e);
	}
	static get observedAttributes() {
		return this.finalize(), this._$Eh && [...this._$Eh.keys()];
	}
	static createProperty(e, t = ae) {
		if (t.state && (t.attribute = !1), this._$Ei(), this.prototype.hasOwnProperty(e) && ((t = Object.create(t)).wrapped = !0), this.elementProperties.set(e, t), !t.noAccessor) {
			let n = Symbol(), r = this.getPropertyDescriptor(e, n, t);
			r !== void 0 && u(this.prototype, e, r);
		}
	}
	static getPropertyDescriptor(e, t, n) {
		let { get: r, set: i } = d(this.prototype, e) ?? {
			get() {
				return this[t];
			},
			set(e) {
				this[t] = e;
			}
		};
		return {
			get: r,
			set(t) {
				let a = r?.call(this);
				i?.call(this, t), this.requestUpdate(e, a, n);
			},
			configurable: !0,
			enumerable: !0
		};
	}
	static getPropertyOptions(e) {
		return this.elementProperties.get(e) ?? ae;
	}
	static _$Ei() {
		if (this.hasOwnProperty(g("elementProperties"))) return;
		let e = m(this);
		e.finalize(), e.l !== void 0 && (this.l = [...e.l]), this.elementProperties = new Map(e.elementProperties);
	}
	static finalize() {
		if (this.hasOwnProperty(g("finalized"))) return;
		if (this.finalized = !0, this._$Ei(), this.hasOwnProperty(g("properties"))) {
			let e = this.properties, t = [...f(e), ...p(e)];
			for (let n of t) this.createProperty(n, e[n]);
		}
		let e = this[Symbol.metadata];
		if (e !== null) {
			let t = litPropertyMetadata.get(e);
			if (t !== void 0) for (let [e, n] of t) this.elementProperties.set(e, n);
		}
		this._$Eh = /* @__PURE__ */ new Map();
		for (let [e, t] of this.elementProperties) {
			let n = this._$Eu(e, t);
			n !== void 0 && this._$Eh.set(n, e);
		}
		this.elementStyles = this.finalizeStyles(this.styles);
	}
	static finalizeStyles(e) {
		let t = [];
		if (Array.isArray(e)) {
			let n = new Set(e.flat(1 / 0).reverse());
			for (let e of n) t.unshift(c(e));
		} else e !== void 0 && t.push(c(e));
		return t;
	}
	static _$Eu(e, t) {
		let n = t.attribute;
		return !1 === n ? void 0 : typeof n == "string" ? n : typeof e == "string" ? e.toLowerCase() : void 0;
	}
	constructor() {
		super(), this._$Ep = void 0, this.isUpdatePending = !1, this.hasUpdated = !1, this._$Em = null, this._$Ev();
	}
	_$Ev() {
		this._$ES = new Promise((e) => this.enableUpdating = e), this._$AL = /* @__PURE__ */ new Map(), this._$E_(), this.requestUpdate(), this.constructor.l?.forEach((e) => e(this));
	}
	addController(e) {
		(this._$EO ??= /* @__PURE__ */ new Set()).add(e), this.renderRoot !== void 0 && this.isConnected && e.hostConnected?.();
	}
	removeController(e) {
		this._$EO?.delete(e);
	}
	_$E_() {
		let e = /* @__PURE__ */ new Map(), t = this.constructor.elementProperties;
		for (let n of t.keys()) this.hasOwnProperty(n) && (e.set(n, this[n]), delete this[n]);
		e.size > 0 && (this._$Ep = e);
	}
	createRenderRoot() {
		let e = this.shadowRoot ?? this.attachShadow(this.constructor.shadowRootOptions);
		return s(e, this.constructor.elementStyles), e;
	}
	connectedCallback() {
		this.renderRoot ??= this.createRenderRoot(), this.enableUpdating(!0), this._$EO?.forEach((e) => e.hostConnected?.());
	}
	enableUpdating(e) {}
	disconnectedCallback() {
		this._$EO?.forEach((e) => e.hostDisconnected?.());
	}
	attributeChangedCallback(e, t, n) {
		this._$AK(e, n);
	}
	_$ET(e, t) {
		let n = this.constructor.elementProperties.get(e), r = this.constructor._$Eu(e, n);
		if (r !== void 0 && !0 === n.reflect) {
			let i = (n.converter?.toAttribute === void 0 ? re : n.converter).toAttribute(t, n.type);
			this._$Em = e, i == null ? this.removeAttribute(r) : this.setAttribute(r, i), this._$Em = null;
		}
	}
	_$AK(e, t) {
		let n = this.constructor, r = n._$Eh.get(e);
		if (r !== void 0 && this._$Em !== r) {
			let e = n.getPropertyOptions(r), i = typeof e.converter == "function" ? { fromAttribute: e.converter } : e.converter?.fromAttribute === void 0 ? re : e.converter;
			this._$Em = r;
			let a = i.fromAttribute(t, e.type);
			this[r] = a ?? this._$Ej?.get(r) ?? a, this._$Em = null;
		}
	}
	requestUpdate(e, t, n, r = !1, i) {
		if (e !== void 0) {
			let a = this.constructor;
			if (!1 === r && (i = this[e]), n ??= a.getPropertyOptions(e), !((n.hasChanged ?? ie)(i, t) || n.useDefault && n.reflect && i === this._$Ej?.get(e) && !this.hasAttribute(a._$Eu(e, n)))) return;
			this.C(e, t, n);
		}
		!1 === this.isUpdatePending && (this._$ES = this._$EP());
	}
	C(e, t, { useDefault: n, reflect: r, wrapped: i }, a) {
		n && !(this._$Ej ??= /* @__PURE__ */ new Map()).has(e) && (this._$Ej.set(e, a ?? t ?? this[e]), !0 !== i || a !== void 0) || (this._$AL.has(e) || (this.hasUpdated || n || (t = void 0), this._$AL.set(e, t)), !0 === r && this._$Em !== e && (this._$Eq ??= /* @__PURE__ */ new Set()).add(e));
	}
	async _$EP() {
		this.isUpdatePending = !0;
		try {
			await this._$ES;
		} catch (e) {
			Promise.reject(e);
		}
		let e = this.scheduleUpdate();
		return e != null && await e, !this.isUpdatePending;
	}
	scheduleUpdate() {
		return this.performUpdate();
	}
	performUpdate() {
		if (!this.isUpdatePending) return;
		if (!this.hasUpdated) {
			if (this.renderRoot ??= this.createRenderRoot(), this._$Ep) {
				for (let [e, t] of this._$Ep) this[e] = t;
				this._$Ep = void 0;
			}
			let e = this.constructor.elementProperties;
			if (e.size > 0) for (let [t, n] of e) {
				let { wrapped: e } = n, r = this[t];
				!0 !== e || this._$AL.has(t) || r === void 0 || this.C(t, void 0, n, r);
			}
		}
		let e = !1, t = this._$AL;
		try {
			e = this.shouldUpdate(t), e ? (this.willUpdate(t), this._$EO?.forEach((e) => e.hostUpdate?.()), this.update(t)) : this._$EM();
		} catch (t) {
			throw e = !1, this._$EM(), t;
		}
		e && this._$AE(t);
	}
	willUpdate(e) {}
	_$AE(e) {
		this._$EO?.forEach((e) => e.hostUpdated?.()), this.hasUpdated || (this.hasUpdated = !0, this.firstUpdated(e)), this.updated(e);
	}
	_$EM() {
		this._$AL = /* @__PURE__ */ new Map(), this.isUpdatePending = !1;
	}
	get updateComplete() {
		return this.getUpdateComplete();
	}
	getUpdateComplete() {
		return this._$ES;
	}
	shouldUpdate(e) {
		return !0;
	}
	update(e) {
		this._$Eq &&= this._$Eq.forEach((e) => this._$ET(e, this[e])), this._$EM();
	}
	updated(e) {}
	firstUpdated(e) {}
};
_.elementStyles = [], _.shadowRootOptions = { mode: "open" }, _[g("elementProperties")] = /* @__PURE__ */ new Map(), _[g("finalized")] = /* @__PURE__ */ new Map(), ne?.({ ReactiveElement: _ }), (h.reactiveElementVersions ??= []).push("2.1.2");
// node_modules/lit-html/lit-html.js
var oe = globalThis, se = (e) => e, ce = oe.trustedTypes, le = ce ? ce.createPolicy("lit-html", { createHTML: (e) => e }) : void 0, ue = "$lit$", v = `lit$${Math.random().toFixed(9).slice(2)}$`, de = "?" + v, fe = `<${de}>`, y = document, pe = () => y.createComment(""), me = (e) => e === null || typeof e != "object" && typeof e != "function", he = Array.isArray, ge = (e) => he(e) || typeof e?.[Symbol.iterator] == "function", _e = "[ 	\n\f\r]", ve = /<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g, ye = /-->/g, be = />/g, b = RegExp(`>|${_e}(?:([^\\s"'>=/]+)(${_e}*=${_e}*(?:[^ \t\n\f\r"'\`<>=]|("|')|))|$)`, "g"), xe = /'/g, Se = /"/g, Ce = /^(?:script|style|textarea|title)$/i, x = ((e) => (t, ...n) => ({
	_$litType$: e,
	strings: t,
	values: n
}))(1), S = Symbol.for("lit-noChange"), C = Symbol.for("lit-nothing"), we = /* @__PURE__ */ new WeakMap(), w = y.createTreeWalker(y, 129);
function Te(e, t) {
	if (!he(e) || !e.hasOwnProperty("raw")) throw Error("invalid template strings array");
	return le === void 0 ? t : le.createHTML(t);
}
var Ee = (e, t) => {
	let n = e.length - 1, r = [], i, a = t === 2 ? "<svg>" : t === 3 ? "<math>" : "", o = ve;
	for (let t = 0; t < n; t++) {
		let n = e[t], s, c, l = -1, u = 0;
		for (; u < n.length && (o.lastIndex = u, c = o.exec(n), c !== null);) u = o.lastIndex, o === ve ? c[1] === "!--" ? o = ye : c[1] === void 0 ? c[2] === void 0 ? c[3] !== void 0 && (o = b) : (Ce.test(c[2]) && (i = RegExp("</" + c[2], "g")), o = b) : o = be : o === b ? c[0] === ">" ? (o = i ?? ve, l = -1) : c[1] === void 0 ? l = -2 : (l = o.lastIndex - c[2].length, s = c[1], o = c[3] === void 0 ? b : c[3] === "\"" ? Se : xe) : o === Se || o === xe ? o = b : o === ye || o === be ? o = ve : (o = b, i = void 0);
		let d = o === b && e[t + 1].startsWith("/>") ? " " : "";
		a += o === ve ? n + fe : l >= 0 ? (r.push(s), n.slice(0, l) + ue + n.slice(l) + v + d) : n + v + (l === -2 ? t : d);
	}
	return [Te(e, a + (e[n] || "<?>") + (t === 2 ? "</svg>" : t === 3 ? "</math>" : "")), r];
}, De = class e {
	constructor({ strings: t, _$litType$: n }, r) {
		let i;
		this.parts = [];
		let a = 0, o = 0, s = t.length - 1, c = this.parts, [l, u] = Ee(t, n);
		if (this.el = e.createElement(l, r), w.currentNode = this.el.content, n === 2 || n === 3) {
			let e = this.el.content.firstChild;
			e.replaceWith(...e.childNodes);
		}
		for (; (i = w.nextNode()) !== null && c.length < s;) {
			if (i.nodeType === 1) {
				if (i.hasAttributes()) for (let e of i.getAttributeNames()) if (e.endsWith(ue)) {
					let t = u[o++], n = i.getAttribute(e).split(v), r = /([.?@])?(.*)/.exec(t);
					c.push({
						type: 1,
						index: a,
						name: r[2],
						strings: n,
						ctor: r[1] === "." ? je : r[1] === "?" ? Me : r[1] === "@" ? Ne : Ae
					}), i.removeAttribute(e);
				} else e.startsWith(v) && (c.push({
					type: 6,
					index: a
				}), i.removeAttribute(e));
				if (Ce.test(i.tagName)) {
					let e = i.textContent.split(v), t = e.length - 1;
					if (t > 0) {
						i.textContent = ce ? ce.emptyScript : "";
						for (let n = 0; n < t; n++) i.append(e[n], pe()), w.nextNode(), c.push({
							type: 2,
							index: ++a
						});
						i.append(e[t], pe());
					}
				}
			} else if (i.nodeType === 8) {
				if (i.data === de) c.push({
					type: 2,
					index: a
				});
				else {
					let e = -1;
					for (; (e = i.data.indexOf(v, e + 1)) !== -1;) c.push({
						type: 7,
						index: a
					}), e += v.length - 1;
				}
			}
			a++;
		}
	}
	static createElement(e, t) {
		let n = y.createElement("template");
		return n.innerHTML = e, n;
	}
};
function T(e, t, n = e, r) {
	if (t === S) return t;
	let i = r === void 0 ? n._$Cl : n._$Co?.[r], a = me(t) ? void 0 : t._$litDirective$;
	return i?.constructor !== a && (i?._$AO?.(!1), a === void 0 ? i = void 0 : (i = new a(e), i._$AT(e, n, r)), r === void 0 ? n._$Cl = i : (n._$Co ??= [])[r] = i), i !== void 0 && (t = T(e, i._$AS(e, t.values), i, r)), t;
}
var Oe = class {
	constructor(e, t) {
		this._$AV = [], this._$AN = void 0, this._$AD = e, this._$AM = t;
	}
	get parentNode() {
		return this._$AM.parentNode;
	}
	get _$AU() {
		return this._$AM._$AU;
	}
	u(e) {
		let { el: { content: t }, parts: n } = this._$AD, r = (e?.creationScope ?? y).importNode(t, !0);
		w.currentNode = r;
		let i = w.nextNode(), a = 0, o = 0, s = n[0];
		for (; s !== void 0;) {
			if (a === s.index) {
				let t;
				s.type === 2 ? t = new ke(i, i.nextSibling, this, e) : s.type === 1 ? t = new s.ctor(i, s.name, s.strings, this, e) : s.type === 6 && (t = new Pe(i, this, e)), this._$AV.push(t), s = n[++o];
			}
			a !== s?.index && (i = w.nextNode(), a++);
		}
		return w.currentNode = y, r;
	}
	p(e) {
		let t = 0;
		for (let n of this._$AV) n !== void 0 && (n.strings === void 0 ? n._$AI(e[t]) : (n._$AI(e, n, t), t += n.strings.length - 2)), t++;
	}
}, ke = class e {
	get _$AU() {
		return this._$AM?._$AU ?? this._$Cv;
	}
	constructor(e, t, n, r) {
		this.type = 2, this._$AH = C, this._$AN = void 0, this._$AA = e, this._$AB = t, this._$AM = n, this.options = r, this._$Cv = r?.isConnected ?? !0;
	}
	get parentNode() {
		let e = this._$AA.parentNode, t = this._$AM;
		return t !== void 0 && e?.nodeType === 11 && (e = t.parentNode), e;
	}
	get startNode() {
		return this._$AA;
	}
	get endNode() {
		return this._$AB;
	}
	_$AI(e, t = this) {
		e = T(this, e, t), me(e) ? e === C || e == null || e === "" ? (this._$AH !== C && this._$AR(), this._$AH = C) : e !== this._$AH && e !== S && this._(e) : e._$litType$ === void 0 ? e.nodeType === void 0 ? ge(e) ? this.k(e) : this._(e) : this.T(e) : this.$(e);
	}
	O(e) {
		return this._$AA.parentNode.insertBefore(e, this._$AB);
	}
	T(e) {
		this._$AH !== e && (this._$AR(), this._$AH = this.O(e));
	}
	_(e) {
		this._$AH !== C && me(this._$AH) ? this._$AA.nextSibling.data = e : this.T(y.createTextNode(e)), this._$AH = e;
	}
	$(e) {
		let { values: t, _$litType$: n } = e, r = typeof n == "number" ? this._$AC(e) : (n.el === void 0 && (n.el = De.createElement(Te(n.h, n.h[0]), this.options)), n);
		if (this._$AH?._$AD === r) this._$AH.p(t);
		else {
			let e = new Oe(r, this), n = e.u(this.options);
			e.p(t), this.T(n), this._$AH = e;
		}
	}
	_$AC(e) {
		let t = we.get(e.strings);
		return t === void 0 && we.set(e.strings, t = new De(e)), t;
	}
	k(t) {
		he(this._$AH) || (this._$AH = [], this._$AR());
		let n = this._$AH, r, i = 0;
		for (let a of t) i === n.length ? n.push(r = new e(this.O(pe()), this.O(pe()), this, this.options)) : r = n[i], r._$AI(a), i++;
		i < n.length && (this._$AR(r && r._$AB.nextSibling, i), n.length = i);
	}
	_$AR(e = this._$AA.nextSibling, t) {
		for (this._$AP?.(!1, !0, t); e !== this._$AB;) {
			let t = se(e).nextSibling;
			se(e).remove(), e = t;
		}
	}
	setConnected(e) {
		this._$AM === void 0 && (this._$Cv = e, this._$AP?.(e));
	}
}, Ae = class {
	get tagName() {
		return this.element.tagName;
	}
	get _$AU() {
		return this._$AM._$AU;
	}
	constructor(e, t, n, r, i) {
		this.type = 1, this._$AH = C, this._$AN = void 0, this.element = e, this.name = t, this._$AM = r, this.options = i, n.length > 2 || n[0] !== "" || n[1] !== "" ? (this._$AH = Array(n.length - 1).fill(/* @__PURE__ */ new String()), this.strings = n) : this._$AH = C;
	}
	_$AI(e, t = this, n, r) {
		let i = this.strings, a = !1;
		if (i === void 0) e = T(this, e, t, 0), a = !me(e) || e !== this._$AH && e !== S, a && (this._$AH = e);
		else {
			let r = e, o, s;
			for (e = i[0], o = 0; o < i.length - 1; o++) s = T(this, r[n + o], t, o), s === S && (s = this._$AH[o]), a ||= !me(s) || s !== this._$AH[o], s === C ? e = C : e !== C && (e += (s ?? "") + i[o + 1]), this._$AH[o] = s;
		}
		a && !r && this.j(e);
	}
	j(e) {
		e === C ? this.element.removeAttribute(this.name) : this.element.setAttribute(this.name, e ?? "");
	}
}, je = class extends Ae {
	constructor() {
		super(...arguments), this.type = 3;
	}
	j(e) {
		this.element[this.name] = e === C ? void 0 : e;
	}
}, Me = class extends Ae {
	constructor() {
		super(...arguments), this.type = 4;
	}
	j(e) {
		this.element.toggleAttribute(this.name, !!e && e !== C);
	}
}, Ne = class extends Ae {
	constructor(e, t, n, r, i) {
		super(e, t, n, r, i), this.type = 5;
	}
	_$AI(e, t = this) {
		if ((e = T(this, e, t, 0) ?? C) === S) return;
		let n = this._$AH, r = e === C && n !== C || e.capture !== n.capture || e.once !== n.once || e.passive !== n.passive, i = e !== C && (n === C || r);
		r && this.element.removeEventListener(this.name, this, n), i && this.element.addEventListener(this.name, this, e), this._$AH = e;
	}
	handleEvent(e) {
		typeof this._$AH == "function" ? this._$AH.call(this.options?.host ?? this.element, e) : this._$AH.handleEvent(e);
	}
}, Pe = class {
	constructor(e, t, n) {
		this.element = e, this.type = 6, this._$AN = void 0, this._$AM = t, this.options = n;
	}
	get _$AU() {
		return this._$AM._$AU;
	}
	_$AI(e) {
		T(this, e);
	}
}, Fe = oe.litHtmlPolyfillSupport;
Fe?.(De, ke), (oe.litHtmlVersions ??= []).push("3.3.3");
var Ie = (e, t, n) => {
	let r = n?.renderBefore ?? t, i = r._$litPart$;
	if (i === void 0) {
		let e = n?.renderBefore ?? null;
		r._$litPart$ = i = new ke(t.insertBefore(pe(), e), e, void 0, n ?? {});
	}
	return i._$AI(e), i;
}, Le = globalThis, E = class extends _ {
	constructor() {
		super(...arguments), this.renderOptions = { host: this }, this._$Do = void 0;
	}
	createRenderRoot() {
		let e = super.createRenderRoot();
		return this.renderOptions.renderBefore ??= e.firstChild, e;
	}
	update(e) {
		let t = this.render();
		this.hasUpdated || (this.renderOptions.isConnected = this.isConnected), super.update(e), this._$Do = Ie(t, this.renderRoot, this.renderOptions);
	}
	connectedCallback() {
		super.connectedCallback(), this._$Do?.setConnected(!0);
	}
	disconnectedCallback() {
		super.disconnectedCallback(), this._$Do?.setConnected(!1);
	}
	render() {
		return S;
	}
};
E._$litElement$ = !0, E.finalized = !0, Le.litElementHydrateSupport?.({ LitElement: E });
var Re = Le.litElementPolyfillSupport;
Re?.({ LitElement: E }), (Le.litElementVersions ??= []).push("4.2.2");
// src/api.ts
var D = "appel_maison", O = {
	info: (e) => e.callWS({ type: `${D}/info` }),
	listDefinitions: (e) => e.callWS({ type: `${D}/definitions/list` }),
	saveDefinition: (e, t) => e.callWS({
		type: `${D}/definitions/save`,
		definition: t
	}),
	deleteDefinition: (e, t) => e.callWS({
		type: `${D}/definitions/delete`,
		definition_id: t
	}),
	listDevices: (e) => e.callWS({ type: `${D}/devices/list` }),
	updateDevice: (e, t, n, r) => e.callWS({
		type: `${D}/devices/update`,
		device_id: t,
		name: n,
		notify_service: r
	}),
	notifyChoices: (e) => e.callWS({ type: `${D}/devices/notify_choices` }),
	revokeDevice: (e, t) => e.callWS({
		type: `${D}/devices/revoke`,
		device_id: t
	}),
	deleteDevice: (e, t) => e.callWS({
		type: `${D}/devices/delete`,
		device_id: t
	}),
	testCall: (e, t, n) => e.callWS({
		type: `${D}/devices/test_call`,
		device_id: t,
		definition_id: n
	}),
	getSettings: (e) => e.callWS({ type: `${D}/settings/get` }),
	saveSettings: (e, t) => e.callWS({
		type: `${D}/settings/save`,
		settings: t
	}),
	history: (e) => e.callWS({ type: `${D}/history` }),
	createPairing: (e, t, n) => e.callWS({
		type: `${D}/pairing/create`,
		user_id: t,
		internal: n
	}),
	listUsers: async (e) => (await e.callWS({ type: "config/auth/list" })).filter((e) => !e.system_generated && e.is_active)
}, ze = (e) => e.map(([e, t]) => ({
	value: e,
	label: t
})), k = (e, t, n, r, i, a = {}) => x`
  <ha-form
    .hass=${e}
    .schema=${t}
    .data=${n}
    .computeLabel=${(e) => r[e.name] ?? e.name}
    .computeHelper=${(e) => a[e.name]}
    @value-changed=${(e) => {
	e.stopPropagation(), i(e.detail.value);
}}
  ></ha-form>
`, A = (e, t, n, r, i = {}) => x`
  <ha-selector
    .hass=${e}
    .selector=${t}
    .value=${n}
    .label=${i.label}
    .helper=${i.helper}
    @value-changed=${(e) => {
	e.stopPropagation(), r(e.detail.value);
}}
  ></ha-selector>
`, j = [
	"top",
	"middle",
	"bottom"
], M = (e) => `${e}${Math.random().toString(36).slice(2, 10)}`, Be = (e, t = "center") => ({
	id: M("r"),
	valign: t,
	columns: e
}), Ve = () => ({
	background: null,
	zones: {
		top: [],
		middle: [],
		bottom: []
	}
}), N = (e, t = null) => {
	let n = M("p");
	return {
		main: n,
		pages: [{
			id: n,
			portrait: e,
			landscape: t
		}]
	};
}, P = (e) => e.pages.find((t) => t.id === e.main), He = (e, t) => ({
	...e,
	pages: e.pages.map((n) => n.id === e.main ? {
		...t,
		id: n.id
	} : n)
}), F = (e, t) => {
	for (let n of j) {
		let r = e.zones[n].findIndex((e) => e.id === t);
		if (r >= 0) return {
			zone: n,
			index: r,
			row: e.zones[n][r]
		};
	}
	return null;
}, I = (e, t) => {
	for (let n of j) for (let [r, i] of e.zones[n].entries()) {
		let e = i.columns.findIndex((e) => e?.id === t);
		if (e >= 0) return {
			zone: n,
			index: r,
			row: i,
			column: e,
			element: i.columns[e]
		};
	}
	return null;
}, Ue = (e) => j.flatMap((t) => e.zones[t].flatMap((e) => e.columns.filter((e) => !!e))), L = (e, t) => {
	let n = structuredClone(e);
	return t(n), n;
}, We = (e) => e.columns.filter((e) => e).length, Ge = (e, t) => {
	let n = I(e, t);
	if (!n) throw Error(`Unknown block ${t}`);
	n.row.columns.splice(n.column, 1);
	let r = !n.row.columns.length;
	return r && e.zones[n.zone].splice(n.index, 1), {
		element: n.element,
		place: n,
		rowRemoved: r
	};
}, Ke = (e, t, n, r) => L(e, (e) => {
	let i, a = n;
	if (typeof r == "string") {
		let n = Ge(e, r);
		i = n.element, n.rowRemoved && n.place.zone === t && n.place.index < a && --a;
	} else i = r;
	e.zones[t].splice(a, 0, Be([{
		...i,
		span: 1
	}]));
}), qe = (e, t, n, r) => L(e, (e) => {
	let i = F(e, t);
	if (!i) throw Error(`Unknown row ${t}`);
	let a = typeof r == "string" && i.row.columns.some((e) => e?.id === r);
	if (!a && i.row.columns.length >= 4) throw Error("La ligne est pleine");
	let o, s = n;
	if (typeof r == "string") {
		let t = I(e, r);
		o = t.element, a ? (t.row.columns.splice(t.column, 1), t.column < s && --s) : Ge(e, r);
	} else o = r;
	i.row.columns.splice(s, 0, o);
}), Je = (e, t, n, r) => L(e, (e) => {
	let i = F(e, t);
	if (!i || i.row.columns[n] !== null) throw Error("Not an empty column");
	let a, o = n;
	if (typeof r == "string") {
		let t = Ge(e, r);
		a = t.element, t.place.row === i.row && t.place.column < o && --o;
	} else a = r;
	i.row.columns[o] = {
		...a,
		span: 1
	};
}), Ye = (e, t, n, r) => L(e, (e) => {
	let i = F(e, t);
	e.zones[i.zone].splice(i.index, 1);
	let a = i.zone === n && i.index < r ? r - 1 : r;
	e.zones[n].splice(a, 0, i.row);
}), Xe = (e, t, n) => {
	let r = F(e, t), i = r.index + n;
	return i < 0 || i >= e.zones[r.zone].length ? e : Ye(e, t, r.zone, n > 0 ? i + 1 : i);
}, Ze = (e, t, n) => {
	let r = Be(Array.from({ length: n }, () => null));
	return {
		layout: L(e, (e) => e.zones[t].push(r)),
		row: r
	};
}, Qe = (e, t) => L(e, (e) => {
	let n = F(e, t);
	e.zones[n.zone].splice(n.index, 1);
}), $e = (e, t) => {
	let n = F(e, t), r = at(n.row);
	return {
		layout: L(e, (e) => e.zones[n.zone].splice(n.index + 1, 0, r)),
		row: r
	};
}, et = (e, t, n) => L(e, (e) => Object.assign(F(e, t).row, n)), tt = (e, t, n) => {
	let r = F(e, t);
	if (n < Math.max(1, We(r.row)) || n > 4) throw Error("Moins de colonnes que de blocs : déplacer ou supprimer des blocs d'abord");
	return L(e, (e) => {
		let r = F(e, t).row.columns;
		for (; r.length < n;) r.push(null);
		for (let e = r.length - 1; r.length > n && e >= 0; e--) r[e] === null && r.splice(e, 1);
	});
}, nt = (e, t) => L(e, (e) => {
	let n = I(e, t);
	n.row.columns[n.column] = null;
}), rt = (e, t, n) => L(e, (e) => {
	let r = I(e, t);
	r.row.columns[r.column] = n;
}), it = (e, t, n) => {
	let r = I(e, t), i = r.column + n;
	return i < 0 || i >= r.row.columns.length ? e : L(e, (e) => {
		let t = F(e, r.row.id).row.columns;
		[t[r.column], t[i]] = [t[i], t[r.column]];
	});
}, at = (e) => JSON.parse(JSON.stringify(e), (e, t) => e === "id" ? M(String(t).charAt(0) || "b") : t), ot = (e) => ({
	...e,
	landscape: at(e.portrait)
}), st = [
	{
		type: "stream",
		label: "Vidéo en direct",
		icon: "mdi:video"
	},
	{
		type: "snapshot",
		label: "Photo",
		icon: "mdi:camera"
	},
	{
		type: "image",
		label: "Image",
		icon: "mdi:image"
	},
	{
		type: "text",
		label: "Texte",
		icon: "mdi:format-text"
	},
	{
		type: "tts",
		label: "Message parlé",
		icon: "mdi:account-voice"
	},
	{
		type: "entity",
		label: "Entité",
		icon: "mdi:shape"
	},
	{
		type: "entity_list",
		label: "Liste d'entités",
		icon: "mdi:format-list-bulleted"
	},
	{
		type: "countdown",
		label: "Compte à rebours",
		icon: "mdi:timer-outline"
	},
	{
		type: "spacer",
		label: "Espace",
		icon: "mdi:arrow-expand-vertical"
	},
	{
		type: "divider",
		label: "Séparateur",
		icon: "mdi:minus"
	},
	{
		type: "button",
		label: "Bouton",
		icon: "mdi:gesture-tap-button"
	}
], R = (e) => st.find((t) => t.type === e), ct = [
	["snapshot", "Photo"],
	["stream", "Vidéo en direct"],
	["image", "Image"]
], lt = {
	stream: {
		camera_entity: "",
		muted: !0,
		fit: "contain",
		radius: 12
	},
	snapshot: { radius: 12 },
	image: {
		image_entity: "",
		radius: 12
	},
	text: {
		text: "Texte",
		align: "center",
		size: "l",
		weight: 500,
		color: "#ffffff"
	},
	tts: { text: "" },
	entity: {
		entity_id: "",
		show_icon: !0
	},
	entity_list: { entity_ids: [] },
	countdown: {
		seconds: 30,
		align: "center",
		size: "m",
		color: "#ffffff"
	},
	spacer: { size: 24 },
	divider: {
		color: "#ffffff",
		opacity: 25,
		thickness: 1
	},
	button: {
		icon: "mdi:gesture-tap",
		color: "#2e7d32",
		text_color: "#ffffff"
	}
}, ut = (e = "") => ({
	id: M("snapshot_"),
	kind: "snapshot",
	entity_id: e
}), dt = (e) => {
	let t = {
		id: M("b"),
		type: e,
		...structuredClone(lt[e])
	};
	if (e === "snapshot") {
		let e = ut();
		return {
			element: {
				...t,
				source: e.id
			},
			sources: [e],
			actions: []
		};
	}
	if (e === "button") {
		let e = {
			id: M("action_"),
			kind: "perform",
			label: "Bouton"
		};
		return {
			element: {
				...t,
				action_id: e.id
			},
			sources: [],
			actions: [e]
		};
	}
	return {
		element: t,
		sources: [],
		actions: []
	};
}, ft = (e) => {
	if (e === "snapshot") {
		let t = ut();
		return {
			background: {
				type: e,
				source: t.id,
				dim: 25
			},
			sources: [t]
		};
	}
	return {
		background: e === "stream" ? {
			type: e,
			camera_entity: "",
			muted: !0,
			dim: 25
		} : {
			type: e,
			image_entity: "",
			dim: 25
		},
		sources: []
	};
}, z = (e, t) => e.data_sources.find((e) => e.id === t.source), B = (e, t) => e.actions.find((e) => e.id === t.action_id), pt = (e) => [e.portrait, ...e.landscape ? [e.landscape] : []], mt = (e) => e.pages.flatMap(pt), ht = ["ringing", "active"], gt = (e) => {
	let t = /* @__PURE__ */ new Set(), n = /* @__PURE__ */ new Map();
	for (let r of ht) for (let i of mt(e.screens[r])) {
		i.background?.source && t.add(i.background.source);
		for (let e of Ue(i)) if (e.source && t.add(e.source), e.action_id) {
			let t = n.get(e.action_id) ?? [];
			t.includes(r) || t.push(r), n.set(e.action_id, t);
		}
	}
	return {
		...e,
		data_sources: e.data_sources.filter((e) => t.has(e.id)),
		actions: e.actions.filter((e) => n.has(e.id)).map((e) => ({
			...e,
			visible_in: n.get(e.id)
		}))
	};
}, _t = { models: [
	{
		id: "galaxy_a56",
		name: "Galaxy A56",
		manufacturer: "Samsung",
		platform: "android",
		form: "phone",
		year: 2025,
		model_ids: ["SM-A566*"],
		screen: {
			width_dp: 412,
			height_dp: 915,
			density: 2.625,
			width_px: 1080,
			height_px: 2400,
			inches: 6.7,
			corner_radius: 24
		},
		areas: {
			cutout: {
				kind: "hole",
				x: 200,
				y: 10,
				width: 12,
				height: 12
			},
			status_bar: 32,
			navigation: {
				kind: "buttons",
				height: 48
			},
			safe: {
				portrait: {
					top: 32,
					bottom: 48,
					left: 0,
					right: 0
				},
				landscape: {
					top: 0,
					bottom: 0,
					left: 32,
					right: 48
				}
			}
		},
		frame: {
			image: "galaxy_a56.svg",
			width: 432,
			height: 935,
			screen: {
				x: 10,
				y: 10,
				width: 412,
				height: 915
			}
		}
	},
	{
		id: "galaxy_s25",
		name: "Galaxy S25",
		manufacturer: "Samsung",
		platform: "android",
		form: "phone",
		year: 2025,
		model_ids: ["SM-S931*"],
		screen: {
			width_dp: 360,
			height_dp: 780,
			density: 3,
			width_px: 1080,
			height_px: 2340,
			inches: 6.2,
			corner_radius: 22
		},
		areas: {
			cutout: {
				kind: "hole",
				x: 174,
				y: 10,
				width: 12,
				height: 12
			},
			status_bar: 32,
			navigation: {
				kind: "buttons",
				height: 48
			},
			safe: {
				portrait: {
					top: 32,
					bottom: 48,
					left: 0,
					right: 0
				},
				landscape: {
					top: 0,
					bottom: 0,
					left: 32,
					right: 48
				}
			}
		},
		frame: {
			image: "galaxy_s25.svg",
			width: 380,
			height: 800,
			screen: {
				x: 10,
				y: 10,
				width: 360,
				height: 780
			}
		}
	},
	{
		id: "pixel_9",
		name: "Pixel 9",
		manufacturer: "Google",
		platform: "android",
		form: "phone",
		year: 2024,
		model_ids: ["Pixel 9"],
		screen: {
			width_dp: 412,
			height_dp: 923,
			density: 2.625,
			width_px: 1080,
			height_px: 2424,
			inches: 6.3,
			corner_radius: 26
		},
		areas: {
			cutout: {
				kind: "hole",
				x: 200,
				y: 12,
				width: 12,
				height: 12
			},
			status_bar: 36,
			navigation: {
				kind: "gesture",
				height: 24
			},
			safe: {
				portrait: {
					top: 36,
					bottom: 24,
					left: 0,
					right: 0
				},
				landscape: {
					top: 0,
					bottom: 24,
					left: 36,
					right: 0
				}
			}
		},
		frame: {
			image: "pixel_9.svg",
			width: 432,
			height: 943,
			screen: {
				x: 10,
				y: 10,
				width: 412,
				height: 923
			}
		}
	},
	{
		id: "compact_android",
		name: "Compact Android 5\"",
		manufacturer: "Generic",
		platform: "android",
		form: "phone",
		year: 2018,
		model_ids: [],
		screen: {
			width_dp: 360,
			height_dp: 640,
			density: 3,
			width_px: 1080,
			height_px: 1920,
			inches: 5,
			corner_radius: 0
		},
		areas: {
			cutout: {
				kind: "none",
				x: 0,
				y: 0,
				width: 0,
				height: 0
			},
			status_bar: 24,
			navigation: {
				kind: "buttons",
				height: 48
			},
			safe: {
				portrait: {
					top: 24,
					bottom: 48,
					left: 0,
					right: 0
				},
				landscape: {
					top: 0,
					bottom: 0,
					left: 0,
					right: 48
				}
			}
		},
		frame: {
			image: "compact_android.svg",
			width: 380,
			height: 660,
			screen: {
				x: 10,
				y: 10,
				width: 360,
				height: 640
			}
		}
	},
	{
		id: "iphone_16",
		name: "iPhone 16",
		manufacturer: "Apple",
		platform: "ios",
		form: "phone",
		year: 2024,
		model_ids: ["iPhone17,3"],
		screen: {
			width_dp: 393,
			height_dp: 852,
			density: 3,
			width_px: 1179,
			height_px: 2556,
			inches: 6.1,
			corner_radius: 55
		},
		areas: {
			cutout: {
				kind: "island",
				x: 134,
				y: 11,
				width: 125,
				height: 37
			},
			status_bar: 54,
			navigation: {
				kind: "gesture",
				height: 34
			},
			safe: {
				portrait: {
					top: 59,
					bottom: 34,
					left: 0,
					right: 0
				},
				landscape: {
					top: 0,
					bottom: 21,
					left: 59,
					right: 59
				}
			}
		},
		frame: {
			image: "iphone_16.svg",
			width: 417,
			height: 876,
			screen: {
				x: 12,
				y: 12,
				width: 393,
				height: 852
			}
		}
	},
	{
		id: "iphone_se",
		name: "iPhone SE",
		manufacturer: "Apple",
		platform: "ios",
		form: "phone",
		year: 2022,
		model_ids: ["iPhone12,8", "iPhone14,6"],
		screen: {
			width_dp: 375,
			height_dp: 667,
			density: 2,
			width_px: 750,
			height_px: 1334,
			inches: 4.7,
			corner_radius: 0
		},
		areas: {
			cutout: {
				kind: "none",
				x: 0,
				y: 0,
				width: 0,
				height: 0
			},
			status_bar: 20,
			navigation: {
				kind: "none",
				height: 0
			},
			safe: {
				portrait: {
					top: 20,
					bottom: 0,
					left: 0,
					right: 0
				},
				landscape: {
					top: 0,
					bottom: 0,
					left: 0,
					right: 0
				}
			}
		},
		frame: {
			image: "iphone_se.svg",
			width: 411,
			height: 823,
			screen: {
				x: 18,
				y: 78,
				width: 375,
				height: 667
			}
		}
	}
] }, vt = (e, t) => {
	let n = e.toLowerCase(), r = t.toLowerCase();
	return n.endsWith("*") ? r.startsWith(n.slice(0, -1)) : r === n;
}, yt = (e, t) => e.models.find((e) => e.model_ids.some((e) => vt(e, t.model))) ?? null, bt = (e, t) => {
	let { width_dp: n, height_dp: r, density: i, insets: a } = t.screen;
	return {
		id: e,
		name: t.model,
		manufacturer: t.manufacturer,
		platform: "android",
		form: "phone",
		year: 0,
		model_ids: [t.model],
		screen: {
			width_dp: n,
			height_dp: r,
			density: i,
			width_px: Math.round(n * i),
			height_px: Math.round(r * i),
			inches: 0,
			corner_radius: 16
		},
		areas: {
			cutout: {
				kind: "none",
				x: 0,
				y: 0,
				width: 0,
				height: 0
			},
			status_bar: a.top,
			navigation: {
				kind: a.bottom ? "buttons" : "none",
				height: a.bottom
			},
			safe: {
				portrait: a,
				landscape: {
					top: 0,
					bottom: 0,
					left: a.top,
					right: a.bottom
				}
			}
		},
		frame: {
			image: null,
			width: n + 20,
			height: r + 20,
			screen: {
				x: 10,
				y: 10,
				width: n,
				height: r
			}
		}
	};
}, xt = (e, t, n) => {
	let r = t.filter((e) => e.hardware && !e.revoked).map((t) => {
		let n = t.hardware, r = yt(e, n) ?? bt(`device_${t.id}`, n);
		return {
			value: `device:${t.id}`,
			label: `${t.name} · ${r.name}`,
			model: r
		};
	}), i = new Set(r.map((e) => e.model.id)), a = n.map((t) => e.models.find((e) => e.id === t)).filter((e) => !!e && !i.has(e.id)).map((e) => ({
		value: `model:${e.id}`,
		label: e.name,
		model: e
	}));
	return [...r, ...a];
}, St = (e, t) => {
	let n = t.text?.trim().toLowerCase();
	return e.models.filter((e) => (!n || `${e.manufacturer} ${e.name}`.toLowerCase().includes(n)) && (!t.manufacturer || e.manufacturer === t.manufacturer) && (!t.platform || e.platform === t.platform) && (!t.form || e.form === t.form) && (t.minInches === void 0 || e.screen.inches >= t.minInches) && (t.maxInches === void 0 || e.screen.inches <= t.maxInches));
}, V = _t, Ct = "others", wt, Tt = (e) => wt ??= e.callWS({ type: "appel_maison/designer/favorites/get" }), Et = (e, t, n) => {
	let r = xt(V, t, n).find((t) => t.value === e);
	if (r) return r.model;
	let i = e.startsWith("model:") ? e.slice(6) : "";
	return V.models.find((e) => e.id === i) ?? V.models[0];
}, Dt = (e) => xt(V, e, [])[0]?.value ?? `model:${V.models[0].id}`, Ot = [
	[
		"",
		"Any size",
		{}
	],
	[
		"small",
		"Up to 5.5\"",
		{ maxInches: 5.5 }
	],
	[
		"medium",
		"5.5\" to 6.5\"",
		{
			minInches: 5.5,
			maxInches: 6.5
		}
	],
	[
		"large",
		"Over 6.5\"",
		{ minInches: 6.5 }
	]
], kt = class extends E {
	static {
		this.properties = {
			hass: { attribute: !1 },
			devices: { attribute: !1 },
			value: {},
			_favorites: { state: !0 },
			_open: { state: !0 },
			_filter: { state: !0 },
			_size: { state: !0 }
		};
	}
	constructor() {
		super(), this._favorites = [], this._open = !1, this._filter = {}, this._size = "";
	}
	connectedCallback() {
		super.connectedCallback(), this.hass && Tt(this.hass).then((e) => this._favorites = e);
	}
	firstUpdated() {
		Tt(this.hass).then((e) => this._favorites = e);
	}
	_choose(e) {
		this.dispatchEvent(new CustomEvent("cb-phone-change", {
			detail: {
				value: e,
				model: Et(e, this.devices, this._favorites)
			},
			bubbles: !0,
			composed: !0
		}));
	}
	_onSelect(e) {
		let t = e.target;
		t.value === Ct ? (t.value = this.value, this._open = !0) : this._choose(t.value);
	}
	async _star(e) {
		let t = this._favorites.includes(e.id) ? this._favorites.filter((t) => t !== e.id) : [...this._favorites, e.id];
		this._favorites = t, wt = this.hass.callWS({
			type: "appel_maison/designer/favorites/save",
			favorites: t
		}), this._favorites = await wt;
	}
	_close() {
		this._open = !1;
	}
	render() {
		let e = xt(V, this.devices ?? [], this._favorites), t = e.some((e) => e.value === this.value) ? void 0 : Et(this.value, this.devices ?? [], this._favorites);
		return x`
      <label class="picker">
        <span class="sr">Téléphone</span>
        <select .value=${this.value} @change=${this._onSelect}>
          ${e.map((e) => x`<option value=${e.value} ?selected=${e.value === this.value}>${e.label}</option>`)}
          ${t ? x`<option value=${this.value} selected>${t.name}</option>` : C}
          <option value=${Ct}>Autres…</option>
        </select>
      </label>
      ${this._open ? this._renderDialog() : C}
    `;
	}
	_renderDialog() {
		let e = St(V, {
			...this._filter,
			...Ot.find(([e]) => e === this._size)[2]
		}), t = [...new Set(V.models.map((e) => e.manufacturer))].sort(), n = (e) => (t) => this._filter = {
			...this._filter,
			[e]: t.target.value || void 0
		};
		return x`
      <div class="backdrop" @click=${(e) => e.target === e.currentTarget && this._close()}>
        <div
          class="dialog"
          role="dialog"
          aria-modal="true"
          aria-labelledby="title"
          @keydown=${(e) => e.key === "Escape" && this._close()}
        >
          <div class="head">
            <h2 id="title">Modèles de téléphone</h2>
            <button class="icon" aria-label="Fermer" @click=${this._close}><ha-icon icon="mdi:close"></ha-icon></button>
          </div>
          <div class="filters">
            <input type="search" placeholder="Rechercher" aria-label="Rechercher" autofocus .value=${this._filter.text ?? ""} @input=${n("text")} />
            <select aria-label="Fabricant" @change=${n("manufacturer")}>
              <option value="">Tous les fabricants</option>
              ${t.map((e) => x`<option ?selected=${this._filter.manufacturer === e}>${e}</option>`)}
            </select>
            <select aria-label="Plateforme" @change=${n("platform")}>
              <option value="">Android et iOS</option>
              <option value="android" ?selected=${this._filter.platform === "android"}>Android</option>
              <option value="ios" ?selected=${this._filter.platform === "ios"}>iOS</option>
            </select>
            <select aria-label="Format" @change=${n("form")}>
              <option value="">Téléphones et tablettes</option>
              <option value="phone" ?selected=${this._filter.form === "phone"}>Téléphones</option>
              <option value="tablet" ?selected=${this._filter.form === "tablet"}>Tablettes</option>
            </select>
            <select aria-label="Taille d'écran" @change=${(e) => this._size = e.target.value}>
              ${Ot.map(([e, t]) => x`<option value=${e} ?selected=${this._size === e}>${t}</option>`)}
            </select>
          </div>
          <ul class="models">
            ${e.length ? e.map((e) => {
			let t = this._favorites.includes(e.id);
			return x`<li>
                    <button
                      class="model"
                      @click=${() => {
				this._choose(`model:${e.id}`), this._close();
			}}
                    >
                      <b>${e.manufacturer} ${e.name}</b>
                      <span>${e.screen.inches}" · ${e.screen.width_dp}×${e.screen.height_dp} dp · ${e.platform === "ios" ? "iOS" : "Android"}</span>
                    </button>
                    <button
                      class="icon"
                      aria-pressed=${t ? "true" : "false"}
                      aria-label=${t ? `Remove ${e.name} from favourites` : `Add ${e.name} to favourites`}
                      @click=${() => void this._star(e)}
                    >
                      <ha-icon icon=${t ? "mdi:star" : "mdi:star-outline"}></ha-icon>
                    </button>
                  </li>`;
		}) : x`<li class="none">Aucun modèle trouvé. Effacer la recherche ou les filtres.</li>`}
          </ul>
        </div>
      </div>
    `;
	}
	static {
		this.styles = o`
    select,
    input {
      font: inherit;
      font-size: 13px;
      padding: 6px 8px;
      border-radius: 8px;
      border: 1px solid var(--divider-color);
      background: var(--card-background-color);
      color: var(--primary-text-color);
      max-width: 220px;
    }
    .sr {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip: rect(0 0 0 0);
    }
    .backdrop {
      position: fixed;
      inset: 0;
      z-index: 10;
      background: rgba(0, 0, 0, 0.45);
      display: grid;
      place-items: center;
      padding: 16px;
    }
    .dialog {
      width: min(560px, 100%);
      max-height: min(640px, 100%);
      display: flex;
      flex-direction: column;
      gap: 12px;
      background: var(--card-background-color);
      color: var(--primary-text-color);
      border-radius: 16px;
      padding: 16px;
      box-shadow: 0 10px 40px rgba(0, 0, 0, 0.35);
    }
    .head {
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    h2 {
      margin: 0;
      font-size: 18px;
      font-weight: 500;
    }
    .filters {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
    .filters input {
      flex: 1 1 160px;
      max-width: none;
    }
    .models {
      list-style: none;
      margin: 0;
      padding: 0;
      overflow: auto;
    }
    .models li {
      display: flex;
      gap: 6px;
      align-items: center;
      border-bottom: 1px solid var(--divider-color);
    }
    .none {
      padding: 12px 4px;
      color: var(--secondary-text-color);
    }
    button {
      font: inherit;
      border: 0;
      background: none;
      color: inherit;
      cursor: pointer;
      border-radius: 8px;
    }
    button:focus-visible {
      outline: 2px solid var(--primary-color);
    }
    .model {
      flex: 1;
      text-align: left;
      padding: 10px 6px;
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .model span {
      font-size: 13px;
      color: var(--secondary-text-color);
    }
    .model:hover {
      background: var(--secondary-background-color);
    }
    .icon {
      width: 40px;
      height: 40px;
      display: grid;
      place-items: center;
    }
    .icon[aria-pressed="true"] {
      color: var(--warning-color, #ffa000);
    }
  `;
	}
};
customElements.define("cb-phone-picker", kt);
// src/designer/preview.ts
var At = /* #__PURE__ */ Object.assign({
	"./devices/frames/compact_android.svg": "data:image/svg+xml,%3csvg%20xmlns='http://www.w3.org/2000/svg'%20viewBox='0%200%20380%20660'%20width='380'%20height='660'%3e%3crect%20x='1'%20y='1'%20width='378'%20height='658'%20rx='10'%20fill='%23141416'%20stroke='%234a4a4e'%20stroke-width='2'/%3e%3crect%20x='10'%20y='10'%20width='360'%20height='640'%20rx='0'%20fill='%23000'/%3e%3c/svg%3e",
	"./devices/frames/galaxy_a56.svg": "data:image/svg+xml,%3csvg%20xmlns='http://www.w3.org/2000/svg'%20viewBox='0%200%20432%20935'%20width='432'%20height='935'%3e%3crect%20x='1'%20y='1'%20width='430'%20height='933'%20rx='34'%20fill='%23141416'%20stroke='%234a4a4e'%20stroke-width='2'/%3e%3crect%20x='10'%20y='10'%20width='412'%20height='915'%20rx='24'%20fill='%23000'/%3e%3c/svg%3e",
	"./devices/frames/galaxy_s25.svg": "data:image/svg+xml,%3csvg%20xmlns='http://www.w3.org/2000/svg'%20viewBox='0%200%20380%20800'%20width='380'%20height='800'%3e%3crect%20x='1'%20y='1'%20width='378'%20height='798'%20rx='32'%20fill='%23141416'%20stroke='%234a4a4e'%20stroke-width='2'/%3e%3crect%20x='10'%20y='10'%20width='360'%20height='780'%20rx='22'%20fill='%23000'/%3e%3c/svg%3e",
	"./devices/frames/iphone_16.svg": "data:image/svg+xml,%3csvg%20xmlns='http://www.w3.org/2000/svg'%20viewBox='0%200%20417%20876'%20width='417'%20height='876'%3e%3crect%20x='1'%20y='1'%20width='415'%20height='874'%20rx='67'%20fill='%23141416'%20stroke='%234a4a4e'%20stroke-width='2'/%3e%3crect%20x='12'%20y='12'%20width='393'%20height='852'%20rx='55'%20fill='%23000'/%3e%3c/svg%3e",
	"./devices/frames/iphone_se.svg": "data:image/svg+xml,%3csvg%20xmlns='http://www.w3.org/2000/svg'%20viewBox='0%200%20411%20823'%20width='411'%20height='823'%3e%3crect%20x='1'%20y='1'%20width='409'%20height='821'%20rx='54'%20fill='%23141416'%20stroke='%234a4a4e'%20stroke-width='2'/%3e%3crect%20x='18'%20y='78'%20width='375'%20height='667'%20rx='0'%20fill='%23000'/%3e%3crect%20x='177.5'%20y='36'%20width='56'%20height='6'%20rx='3'%20fill='%233a3a3c'/%3e%3ccircle%20cx='205.5'%20cy='784'%20r='26'%20fill='none'%20stroke='%233a3a3c'%20stroke-width='3'/%3e%3c/svg%3e",
	"./devices/frames/pixel_9.svg": "data:image/svg+xml,%3csvg%20xmlns='http://www.w3.org/2000/svg'%20viewBox='0%200%20432%20943'%20width='432'%20height='943'%3e%3crect%20x='1'%20y='1'%20width='430'%20height='941'%20rx='36'%20fill='%23141416'%20stroke='%234a4a4e'%20stroke-width='2'/%3e%3crect%20x='10'%20y='10'%20width='412'%20height='923'%20rx='26'%20fill='%23000'/%3e%3c/svg%3e"
}), jt = {
	s: 14,
	m: 17,
	l: 22,
	xl: 30
}, H = {
	top: "Haut",
	middle: "Milieu",
	bottom: "Bas"
}, Mt = {
	top: "flex-start",
	center: "center",
	bottom: "flex-end"
}, Nt = (e, t, n) => {
	let r = P(e.screens[t]), i = n === "landscape" ? r.landscape : null;
	return {
		layout: i ?? r.portrait,
		automatic: n === "landscape" && !i
	};
}, Pt, Ft = () => {
	if (customElements.get("ha-camera-stream") || Pt) return;
	let e = window.loadCardHelpers;
	Pt = e?.().then((e) => e.createCardElement({
		type: "picture-entity",
		entity: "camera.none",
		camera_view: "live"
	}));
}, It = (e) => e?.attributes.entity_picture, U = (e) => x`<div class="placeholder">${e}</div>`, Lt = (e, t, n) => {
	if (!t) return U("Choisir une caméra");
	let r = e.states[t];
	return !r || r.state === "unavailable" ? U("Caméra indisponible") : (Ft(), x`<ha-camera-stream .hass=${e} .stateObj=${r} .fitMode=${n} muted></ha-camera-stream>`);
}, Rt = (e, t, n) => {
	if (!t) return U("Choisir une caméra");
	let r = It(e.states[t]);
	return r && e.states[t]?.state !== "unavailable" ? x`<img src=${r} alt="" style="object-fit:${n}" />` : U("Caméra indisponible");
}, zt = (e, t) => t.image_entity ? It(e.states[t.image_entity]) : t.url || void 0, Bt = (e, t) => {
	let n = z(e.definition, t);
	return n?.kind === "template" ? x`<cb-template .hass=${e.hass} .template=${n.template}></cb-template>` : t.text ?? "";
}, Vt = (e, t, n) => {
	let r = e.states[t];
	if (!r) return x`<div class="e-entity">${t || "Choisir une entité"}</div>`;
	let i = e.formatEntityState;
	return x`<div class="e-entity">
    ${n ? x`<ha-state-icon .hass=${e} .stateObj=${r}></ha-state-icon>` : C}
    <span>${r.attributes.friendly_name ?? t}</span>
    <small>${i ? i(r) : r.state}</small>
  </div>`;
}, Ht = (e, t) => {
	let { hass: n, definition: r } = e;
	switch (t.type) {
		case "stream": return x`<div class="e-media" style="border-radius:${t.radius ?? 12}px">${Lt(n, t.camera_entity, t.fit ?? "contain")}</div>`;
		case "snapshot": {
			let e = z(r, t);
			return x`<div class="e-media" style="border-radius:${t.radius ?? 12}px">
        ${Rt(n, e?.kind === "snapshot" ? e.entity_id : void 0, "contain")}
      </div>`;
		}
		case "image": {
			let e = zt(n, t);
			return x`<div class="e-media" style="border-radius:${t.radius ?? 12}px">
        ${e ? x`<img src=${e} alt="" />` : U("Choose an image")}
      </div>`;
		}
		case "text": return x`<div
        class="e-text"
        style="text-align:${t.align ?? "center"};font-size:${jt[t.size ?? "m"]}px;font-weight:${t.weight ?? 400};color:${t.color ?? "#fff"}"
      >
        ${Bt(e, t)}
      </div>`;
		case "tts": return x`<div class="e-tts"><ha-icon icon="mdi:account-voice"></ha-icon><span>${Bt(e, t)}</span></div>`;
		case "entity": return Vt(n, t.entity_id ?? "", t.show_icon ?? !0);
		case "entity_list": {
			let e = z(r, t), i = e?.kind === "active_entities" ? e.entity_ids : t.entity_ids ?? [], a = e?.kind === "active_entities" ? i.filter((t) => n.states[t]?.state === e.state) : i;
			return x`<div class="e-list">
        ${a.length ? a.map((e) => Vt(n, e, !0)) : x`<div class="e-entity muted">${i.length ? `None ${e?.kind === "active_entities" ? e.state : ""} now` : "Choisir les entités"}</div>`}
      </div>`;
		}
		case "countdown": {
			let e = t.seconds ?? 0;
			return x`<div
        class="e-count"
        style="text-align:${t.align ?? "center"};font-size:${jt[t.size ?? "m"]}px;color:${t.color ?? "#fff"}"
      >
        ${String(Math.floor(e / 60)).padStart(2, "0")}:${String(e % 60).padStart(2, "0")}
      </div>`;
		}
		case "spacer": return x`<div style="height:${typeof t.size == "number" ? t.size : 24}px"></div>`;
		case "divider": return x`<div class="e-divider" style="height:${t.thickness ?? 1}px;background:${t.color ?? "#fff"};opacity:${(t.opacity ?? 25) / 100}"></div>`;
		case "button": {
			let e = B(r, t);
			return x`<div class="e-button" style="background:${t.color ?? "#2e7d32"};color:${t.text_color ?? "#fff"}">
        ${t.icon ? x`<ha-icon icon=${t.icon}></ha-icon>` : C}<span>${e?.label || "Bouton"}</span>
      </div>`;
		}
	}
}, Ut = (e, t) => {
	if (!t) return C;
	let { hass: n } = e, r = z(e.definition, t), i = t.type === "stream" ? t.camera_entity : r?.kind === "snapshot" ? r.entity_id : void 0, a = t.type === "image" ? zt(n, t) : i ? It(n.states[i]) : void 0, o = t.type === "stream" ? Lt(n, i, "contain") : t.type === "snapshot" ? Rt(n, i, "contain") : a ? x`<img src=${a} alt="" />` : U("Choisir une image");
	return x`<div class="bg">
    ${a ? x`<img class="bg-fill" src=${a} alt="" />` : C}
    <div class="bg-main">${o}</div>
    <div class="bg-dim" style="background:rgba(0,0,0,${(t.dim ?? 0) / 100})"></div>
  </div>`;
}, Wt = (e, t, n) => e.editable && e.selection?.kind === t && e.selection.id === n, Gt = (e, t, n, r) => x`
  <div class="row ${Wt(e, "row", t.id) ? "sel" : ""}" data-row=${t.id} style="align-items:${Mt[t.valign]}">
    ${t.columns.map((r, i) => r ? x`<div
            class="blk ${Wt(e, "block", r.id) ? "sel" : ""}"
            style="flex-grow:${r.span ?? 1}"
            data-blk=${n ? r.id : C}
            draggable=${n ? "true" : C}
            tabindex=${n ? 0 : C}
            role=${n ? "button" : C}
            aria-label=${n ? `${R(r.type).label} block` : C}
          >
            <div class="in">${Ht(e, r)}</div>
          </div>` : n ? x`<div class="slot" data-slot="${t.id}:${i}" role="button" tabindex="0" aria-label="Colonne vide ${i + 1}, déposer un bloc ici">+</div>` : x`<div class="empty"></div>`)}
    ${n ? x`<div class="rowtools">
          <button draggable="true" data-rowdrag=${t.id} aria-label="Déplacer la ligne ${r}"><ha-icon icon="mdi:drag"></ha-icon></button>
          <button data-rowact="select:${t.id}" aria-label="Réglages de la ligne ${r}"><ha-icon icon="mdi:cog"></ha-icon></button>
          <button data-rowact="up:${t.id}" aria-label="Monter la ligne ${r}"><ha-icon icon="mdi:chevron-up"></ha-icon></button>
          <button data-rowact="down:${t.id}" aria-label="Descendre la ligne ${r}"><ha-icon icon="mdi:chevron-down"></ha-icon></button>
          <button data-rowact="delete:${t.id}" aria-label="Supprimer la ligne ${r}"><ha-icon icon="mdi:delete"></ha-icon></button>
        </div>` : C}
  </div>
`, Kt = (e, t, n, r) => {
	let i = t.zones[n];
	return x`<div class="zone z-${n} ${Wt(e, "zone", n) ? "sel" : ""}" data-zone=${n}>
    ${r ? x`<span class="ztag">${H[n]}</span>` : C}
    ${r ? i.length ? x`<div class="dz" data-dz="${n}:0"></div>
            ${i.map((t, r) => x`${Gt(e, t, !0, r + 1)}<div class="dz" data-dz="${n}:${r + 1}"></div>`)}` : x`<div class="dz fill" data-dz="${n}:0">Déposer des blocs ici</div>` : i.map((t, n) => Gt(e, t, !1, n + 1))}
  </div>`;
}, qt = (e, t, n) => x`<div class="round"><i style="background:${n}"><ha-icon icon=${t}></ha-icon></i>${e}</div>`, Jt = (e) => e === "ringing" ? x`${qt("Refuser", "mdi:phone-hangup", "#d32f2f")}${qt("Répondre", "mdi:phone", "#2e7d32")}` : qt("Raccrocher", "mdi:phone-hangup", "#d32f2f"), Yt = (e, t, n) => {
	let r = t === "landscape", i = r ? e.frame.height : e.frame.width, a = r ? e.frame.width : e.frame.height;
	return {
		width: i,
		height: a,
		scale: Math.min(1, n.width / i, Math.max(200, n.height) / a)
	};
}, Xt = (e) => {
	let { model: t, orientation: n } = e, r = n === "landscape", { layout: i, automatic: a } = Nt(e.definition, e.screen, n), o = e.editable && !a, { width: s, height: c, scale: l } = Yt(t, n, e.room), u = t.frame, d = r ? {
		left: u.screen.y,
		top: u.width - u.screen.x - u.screen.width,
		width: u.screen.height,
		height: u.screen.width
	} : {
		left: u.screen.x,
		top: u.screen.y,
		width: u.screen.width,
		height: u.screen.height
	}, f = t.areas, p = f.cutout, m = r ? {
		left: p.y,
		top: u.screen.width - p.x - p.width,
		width: p.height,
		height: p.width
	} : {
		left: p.x,
		top: p.y,
		width: p.width,
		height: p.height
	}, h = r ? f.safe.landscape : f.safe.portrait, ee = u.image ? At[`./devices/frames/${u.image}`] : void 0, te = x`<div class="head">
    <b>${e.definition.name || "Nom de l'appel"}</b><span>${e.screen === "ringing" ? "Appel entrant" : "Appel en cours"}</span>
  </div>`, ne = j.map((t) => Kt(e, i, t, o));
	return x`
    <div class="phone-box" style="width:${s * l}px;height:${c * l}px">
      <div class="phone" style="width:${s}px;height:${c}px;transform:scale(${l})">
        ${ee ? x`<img
              class="frame"
              src=${ee}
              alt=""
              style="width:${u.width}px;height:${u.height}px;${r ? `transform:translate(0, ${u.width}px) rotate(-90deg)` : ""}"
            />` : x`<div class="frame plain" style="width:${s}px;height:${c}px;border-radius:${t.screen.corner_radius + 10}px"></div>`}
        <div
          class="screen ${o ? "edit" : ""}"
          data-screen
          style="left:${d.left}px;top:${d.top}px;width:${d.width}px;height:${d.height}px;border-radius:${t.screen.corner_radius}px"
        >
          ${Ut(e, i.background)}
          ${!r && f.status_bar ? x`<div class="sbar" style="height:${f.status_bar}px"><span>18:42</span><span>82%</span></div>` : C}
          ${r && a ? x`<div class="call land auto" style="padding-left:${h.left}px">
                <div class="media"></div>
                <div class="shade" style="padding:${h.top}px ${h.right}px ${h.bottom}px 0">
                  <div class="side" style="width:${d.width * .44}px">${te}${ne}</div>
                  <div class="ctrls">${Jt(e.screen)}</div>
                </div>
              </div>` : x`<div
                class="call ${r ? "land" : ""}"
                style="padding:${r ? h.top : 0}px ${h.right}px ${r ? h.bottom : 0}px ${h.left}px"
              >
                ${r ? x`<div class="side">${te}${ne}</div><div class="ctrls">${Jt(e.screen)}</div>` : x`${te}${ne}<div class="ctrls">${Jt(e.screen)}</div>`}
              </div>`}
          ${!r && f.navigation.height ? x`<div class="nbar" style="height:${f.navigation.height}px">
                ${f.navigation.kind === "gesture" ? x`<i></i>` : x`<span>◁</span><span>○</span><span>▢</span>`}
              </div>` : C}
          ${p.kind === "none" ? C : x`<span
                class="cut"
                style="left:${m.left}px;top:${m.top}px;width:${m.width}px;height:${m.height}px;border-radius:${Math.min(m.width, m.height) / 2}px"
              ></span>`}
        </div>
      </div>
    </div>
  `;
}, Zt = o`
  .phone-box {
    position: relative;
    flex: none;
  }
  .phone {
    position: absolute;
    left: 0;
    top: 0;
    transform-origin: 0 0;
  }
  .frame {
    position: absolute;
    left: 0;
    top: 0;
    transform-origin: 0 0;
    pointer-events: none;
  }
  .frame.plain {
    background: #141416;
    box-shadow: inset 0 0 0 2px #4a4a4e;
  }
  .screen {
    position: absolute;
    overflow: hidden;
    background: #101418;
    color: #fff;
    display: flex;
    flex-direction: column;
    font-family: Roboto, "Noto Sans", sans-serif;
    line-height: 1.3;
  }
  .bg,
  .bg-main,
  .bg-dim {
    position: absolute;
    inset: 0;
    pointer-events: none;
  }
  .bg {
    overflow: hidden;
  }
  .bg-fill {
    position: absolute;
    inset: -30px;
    width: calc(100% + 60px);
    height: calc(100% + 60px);
    object-fit: cover;
    filter: blur(24px) brightness(0.75);
  }
  .bg-main {
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .bg-main img {
    width: 100%;
    height: 100%;
    object-fit: contain;
    display: block;
  }
  /* The player keeps the camera proportions: centred, letterboxed. */
  .bg-main ha-camera-stream,
  .e-media ha-camera-stream {
    width: 100%;
    display: block;
  }
  .sbar {
    position: relative;
    flex: none;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 24px;
    font-size: 13px;
    font-weight: 500;
    z-index: 2;
  }
  .nbar {
    flex: none;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 64px;
    font-size: 15px;
    z-index: 2;
    opacity: 0.8;
  }
  .nbar i {
    width: 110px;
    height: 4px;
    border-radius: 2px;
    background: rgba(255, 255, 255, 0.8);
  }
  .cut {
    position: absolute;
    background: #000;
    z-index: 3;
  }
  .call {
    position: relative;
    z-index: 1;
    flex: 1;
    display: flex;
    flex-direction: column;
    min-height: 0;
  }
  .call.land {
    flex-direction: row;
  }
  .land .media {
    flex: 1;
  }
  .land .side {
    flex: 1;
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  .land.auto .shade {
    display: flex;
    background: rgba(0, 0, 0, 0.25);
  }
  .land.auto .side {
    flex: none;
  }
  .head {
    flex: none;
    text-align: center;
    padding: 24px 16px 0;
    text-shadow: 0 0 6px #000;
  }
  .head b {
    display: block;
    font-size: 22px;
    font-weight: 600;
  }
  .head span {
    font-size: 15px;
    opacity: 0.85;
  }
  .zone {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 0 16px;
  }
  .z-top {
    padding-top: 12px;
  }
  .z-middle {
    flex: 1;
    justify-content: center;
    overflow: auto;
    min-height: 0;
    padding-top: 8px;
    padding-bottom: 8px;
  }
  .edit .zone {
    gap: 0;
    border: 1px dashed rgba(255, 255, 255, 0.25);
    border-radius: 10px;
    margin: 4px 6px;
    padding: 20px 6px 4px;
    min-height: 48px;
  }
  .edit .zone.sel {
    border: 1px solid var(--primary-color);
  }
  .ztag {
    position: absolute;
    left: 6px;
    top: 3px;
    font-size: 11px;
    line-height: 15px;
    background: #2b3238;
    color: #cfd8dc;
    padding: 0 6px;
    border-radius: 7px;
  }
  .row {
    position: relative;
    display: flex;
    gap: 8px;
  }
  .edit .row {
    padding: 3px;
    border-radius: 8px;
    border: 1px dashed transparent;
  }
  .edit .row:hover {
    border-color: rgba(255, 255, 255, 0.35);
  }
  .edit .row.sel {
    border: 1px solid var(--primary-color);
  }
  .blk,
  .empty {
    position: relative;
    flex: 1 1 0;
    min-width: 0;
    display: flex;
  }
  .edit .blk {
    border-radius: 8px;
    outline: 2px solid transparent;
    cursor: pointer;
  }
  .edit .blk:hover {
    outline-color: rgba(79, 195, 247, 0.55);
  }
  .blk.sel {
    outline-color: var(--primary-color) !important;
  }
  .blk > .in {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    justify-content: center;
  }
  .slot {
    flex: 1 1 0;
    min-height: 44px;
    border: 1px dashed rgba(255, 255, 255, 0.4);
    border-radius: 8px;
    display: grid;
    place-items: center;
    font-size: 18px;
    color: rgba(255, 255, 255, 0.75);
    cursor: pointer;
  }
  .dragging .slot {
    background: rgba(79, 195, 247, 0.12);
  }
  .slot.over {
    background: rgba(79, 195, 247, 0.45);
    border-color: var(--primary-color);
  }
  .rowtools {
    position: absolute;
    right: 4px;
    top: -14px;
    display: none;
    gap: 3px;
    z-index: 4;
  }
  .edit .row:hover .rowtools,
  .edit .row:focus-within .rowtools,
  .edit .row.sel .rowtools {
    display: flex;
  }
  .rowtools button {
    width: 28px;
    height: 28px;
    border-radius: 14px;
    border: 0;
    background: var(--card-background-color, #fff);
    color: var(--primary-text-color);
    box-shadow: 0 1px 4px rgba(0, 0, 0, 0.3);
    display: grid;
    place-items: center;
    padding: 0;
    cursor: pointer;
    --mdc-icon-size: 16px;
  }
  .rowtools button[draggable] {
    cursor: grab;
  }
  .dz {
    height: 6px;
    border-radius: 4px;
    margin: 1px 0;
  }
  .dragging .dz {
    height: 14px;
    background: rgba(79, 195, 247, 0.15);
  }
  .dz.over {
    height: 26px;
    background: rgba(79, 195, 247, 0.55);
  }
  .dz.fill {
    flex: 1;
    min-height: 26px;
    display: grid;
    place-items: center;
    font-size: 12px;
    color: rgba(255, 255, 255, 0.55);
  }
  .ctrls {
    flex: none;
    display: flex;
    justify-content: space-evenly;
    padding: 24px 0;
  }
  .land .ctrls {
    flex-direction: column;
    justify-content: center;
    gap: 32px;
    padding: 0 24px;
  }
  .round {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
    font-size: 14px;
    text-shadow: 0 0 6px #000;
  }
  .round i {
    width: 72px;
    height: 72px;
    border-radius: 36px;
    display: grid;
    place-items: center;
    --mdc-icon-size: 34px;
  }
  .placeholder {
    flex: 1;
    min-height: inherit;
    display: grid;
    place-items: center;
    font-size: 13px;
    color: rgba(255, 255, 255, 0.7);
    background: #263238;
    text-align: center;
    padding: 8px;
  }
  .bg-main .placeholder {
    height: 100%;
  }
  .e-media {
    position: relative;
    aspect-ratio: 16 / 9;
    overflow: hidden;
    background: #000;
    display: flex;
    align-items: center;
  }
  .e-media img {
    width: 100%;
    height: 100%;
    object-fit: contain;
    display: block;
  }
  .e-text {
    overflow-wrap: anywhere;
    text-shadow: 0 0 5px rgba(0, 0, 0, 0.6);
  }
  .e-tts {
    display: flex;
    gap: 8px;
    align-items: center;
    font-size: 14px;
    padding: 8px 10px;
    border-radius: 12px;
    background: rgba(255, 255, 255, 0.08);
    --mdc-icon-size: 18px;
  }
  .e-entity {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 10px 12px;
    border-radius: 12px;
    background: rgba(255, 255, 255, 0.1);
    font-size: 15px;
    --mdc-icon-size: 20px;
  }
  .e-entity small {
    margin-left: auto;
    opacity: 0.8;
    font-size: 14px;
  }
  .e-entity.muted {
    opacity: 0.7;
  }
  .e-list {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .e-count {
    font-variant-numeric: tabular-nums;
    font-weight: 500;
  }
  .e-divider {
    margin: 6px 0;
  }
  .e-button {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    min-height: 48px;
    border-radius: 24px;
    padding: 0 16px;
    font-weight: 600;
    font-size: 15px;
    --mdc-icon-size: 20px;
  }
`, Qt = class extends E {
	static {
		this.properties = {
			hass: { attribute: !1 },
			template: {},
			_result: { state: !0 }
		};
	}
	disconnectedCallback() {
		super.disconnectedCallback(), this._stop();
	}
	_stop() {
		this._unsubscribe?.then((e) => e()).catch(() => void 0), this._unsubscribe = void 0, this._subscribed = void 0;
	}
	updated() {
		this.hass && this._subscribed !== this.template && (this._stop(), this._subscribed = this.template, this._result = void 0, this._unsubscribe = this.hass.connection.subscribeMessage((e) => this._result = e.error ? void 0 : String(e.result ?? ""), {
			type: "render_template",
			template: this.template,
			report_errors: !0
		}), this._unsubscribe.catch(() => this._result = void 0));
	}
	render() {
		return this._result?.trim() ? this._result : x`<span class="raw">${this.template}</span>`;
	}
	static {
		this.styles = o`
    .raw {
      opacity: 0.7;
      font-family: monospace;
      font-size: 0.8em;
    }
  `;
	}
};
customElements.define("cb-template", Qt);
// src/designer/properties.ts
var W = (e) => ({ select: {
	mode: "dropdown",
	options: e.map(([e, t]) => ({
		value: e,
		label: t
	}))
} }), $t = W([
	["left", "Gauche"],
	["center", "Centre"],
	["right", "Droite"]
]), en = W([
	["s", "Petit"],
	["m", "Moyen"],
	["l", "Grand"],
	["xl", "Très grand"]
]), tn = W([
	["400", "Normal"],
	["500", "Moyen"],
	["700", "Gras"]
]), nn = W([["text", "Texte fixe"], ["template", "Modèle (données de l'appel)"]]), rn = { entity: { filter: { domain: "camera" } } }, G = (e, t, n = 1, r) => ({ number: {
	min: e,
	max: t,
	step: n,
	mode: "slider",
	...r ? { unit_of_measurement: r } : {}
} }), an = (e) => e && /^#[0-9a-f]{6}$/i.test(e) ? [
	1,
	3,
	5
].map((t) => parseInt(e.slice(t, t + 2), 16)) : void 0, on = (e, t) => Array.isArray(e) && e.length === 3 ? `#${e.map((e) => Math.round(e).toString(16).padStart(2, "0")).join("")}` : t, sn = (e, t) => ({
	...e,
	data_sources: e.data_sources.some((e) => e.id === t.id) ? e.data_sources.map((e) => e.id === t.id ? t : e) : [...e.data_sources, t]
}), cn = (e, t) => ({
	...e,
	actions: e.actions.map((e) => e.id === t.id ? t : e)
}), K = (e, ...t) => {
	let n = { ...e };
	for (let e of t) delete n[e];
	return n;
}, ln = (e, t, n, r, i) => {
	let a = z(e, t), o = a?.kind === "template" ? a.template : void 0, s = o === void 0 ? "text" : "template";
	return {
		schema: [
			{
				name: "mode",
				selector: nn
			},
			s === "template" ? {
				name: "template",
				selector: { template: {} }
			} : {
				name: "text",
				selector: { text: { multiline: !0 } }
			},
			...r
		],
		data: {
			mode: s,
			text: t.text ?? "",
			template: o,
			...i
		},
		apply: (r, i) => {
			if (r.mode === "template") {
				let o = s === "template" ? r.template ?? "" : r.text ?? "", c = a?.kind === "template" ? a.id : M("text_");
				return n(sn(e, {
					id: c,
					kind: "template",
					template: o
				}), {
					...K(t, "text"),
					...i,
					source: c
				});
			}
			let o = s === "text" ? r.text ?? "" : r.template ?? "";
			return n(e, {
				...K(t, "source"),
				...i,
				text: o
			});
		}
	};
}, un = (e, t) => ({
	schema: [
		{
			name: "align",
			selector: $t
		},
		{
			name: "size",
			selector: en
		},
		...t ? [{
			name: "weight",
			selector: tn
		}] : [],
		{
			name: "color",
			selector: { color_rgb: {} }
		}
	],
	data: {
		align: e.align,
		size: e.size,
		weight: e.weight === void 0 ? void 0 : String(e.weight),
		color: an(e.color)
	},
	style: (n) => ({
		align: n.align,
		size: n.size,
		...t ? { weight: Number(n.weight ?? 400) } : {},
		color: on(n.color, e.color ?? "#ffffff")
	})
}), dn = {
	camera_entity: "Caméra",
	camera: "Caméra",
	muted: "Sans le son",
	fit: "Cadrage",
	radius: "Arrondi des coins",
	image_entity: "Entité image",
	url: "Ou une adresse d'image",
	mode: "Contenu",
	text: "Texte",
	template: "Modèle",
	align: "Alignement",
	size: "Taille",
	weight: "Graisse",
	color: "Couleur",
	entity_id: "Entité",
	show_icon: "Afficher l'icône",
	entity_ids: "Entités",
	state: "Seulement celles dans cet état (facultatif)",
	seconds: "Secondes",
	height: "Hauteur",
	thickness: "Épaisseur",
	opacity: "Opacité",
	label: "Libellé",
	icon: "Icône",
	text_color: "Couleur du texte",
	kind: "À l'appui",
	target: "Numéro de téléphone ou adresse",
	requires_code: "Demander d'abord un code (ex. code de l'alarme)",
	close_call_after: "Terminer l'appel ensuite",
	require_confirm: "Demander une confirmation",
	require_biometric: "Exiger l'empreinte ou le déverrouillage",
	span: "Largeur dans la ligne",
	type: "Type",
	dim: "Assombrir"
}, fn = {
	template: "Modèle Home Assistant, calculé au début de l'appel avec les variables de appel_maison.trigger_call.",
	requires_code: "Le code saisi sur le téléphone est envoyé dans le champ code de l'action (ex. désarmer l'alarme), ou disponible dans le script avec {{ code }}.",
	state: "N'affiche que les entités dans cet état au début de l'appel, ex. on ou open."
}, pn = [
	["perform", "Exécuter une action Home Assistant"],
	["script", "Lancer un script Home Assistant"],
	["acknowledge", "Prendre en charge (arrêter la sonnerie ailleurs)"],
	["hangup", "Raccrocher"],
	["tel", "Appeler un numéro"],
	["url", "Ouvrir une page web"]
], mn = (e, t, n) => {
	let r = {
		labels: dn,
		helpers: fn
	};
	switch (t.type) {
		case "stream": return {
			...r,
			helpers: fn,
			schema: [
				{
					name: "camera_entity",
					selector: rn
				},
				{
					name: "muted",
					selector: { boolean: {} }
				},
				{
					name: "fit",
					selector: W([["contain", "Image entière"], ["cover", "Remplir le bloc"]])
				},
				{
					name: "radius",
					selector: G(0, 48)
				}
			],
			data: {
				camera_entity: t.camera_entity,
				muted: t.muted ?? !0,
				fit: t.fit ?? "contain",
				radius: t.radius ?? 12
			},
			apply: (r) => n(e, {
				...t,
				camera_entity: r.camera_entity ?? "",
				muted: !!r.muted,
				fit: r.fit,
				radius: r.radius
			})
		};
		case "snapshot": {
			let i = z(e, t), a = i?.kind === "snapshot" ? i.entity_id : "";
			return {
				...r,
				schema: [{
					name: "camera",
					selector: rn
				}, {
					name: "radius",
					selector: G(0, 48)
				}],
				data: {
					camera: a,
					radius: t.radius ?? 12
				},
				apply: (r) => n(sn(e, {
					id: t.source,
					kind: "snapshot",
					entity_id: r.camera ?? ""
				}), {
					...t,
					radius: r.radius
				})
			};
		}
		case "image": return {
			...r,
			schema: [
				{
					name: "image_entity",
					selector: { entity: { filter: { domain: "image" } } }
				},
				{
					name: "url",
					selector: { text: { type: "url" } }
				},
				{
					name: "radius",
					selector: G(0, 48)
				}
			],
			data: {
				image_entity: t.image_entity,
				url: t.url,
				radius: t.radius ?? 12
			},
			apply: (r) => n(e, {
				...K(t, "image_entity", "url"),
				...r.image_entity ? { image_entity: r.image_entity } : {},
				...r.url ? { url: r.url } : {},
				radius: r.radius
			})
		};
		case "text": {
			let i = un(t, !0), a = ln(e, t, n, i.schema, i.data);
			return {
				...r,
				schema: a.schema,
				data: a.data,
				apply: (e) => a.apply(e, i.style(e))
			};
		}
		case "tts": {
			let i = ln(e, t, n, [], {});
			return {
				...r,
				helpers: fn,
				schema: i.schema,
				data: i.data,
				apply: (e) => i.apply(e, {})
			};
		}
		case "entity": return {
			...r,
			schema: [{
				name: "entity_id",
				selector: { entity: {} }
			}, {
				name: "show_icon",
				selector: { boolean: {} }
			}],
			data: {
				entity_id: t.entity_id,
				show_icon: t.show_icon ?? !0
			},
			apply: (r) => n(e, {
				...t,
				entity_id: r.entity_id ?? "",
				show_icon: !!r.show_icon
			})
		};
		case "entity_list": {
			let i = z(e, t), a = i?.kind === "active_entities" ? i : void 0;
			return {
				...r,
				schema: [{
					name: "entity_ids",
					selector: { entity: { multiple: !0 } }
				}, {
					name: "state",
					selector: { text: {} }
				}],
				data: {
					entity_ids: a?.entity_ids ?? t.entity_ids ?? [],
					state: a?.state ?? ""
				},
				apply: (r) => {
					let i = r.entity_ids ?? [], o = String(r.state ?? "").trim();
					if (!o) return n(e, {
						...K(t, "source"),
						entity_ids: i
					});
					let s = a?.id ?? M("entities_");
					return n(sn(e, {
						id: s,
						kind: "active_entities",
						entity_ids: i,
						state: o
					}), {
						...K(t, "entity_ids"),
						source: s
					});
				}
			};
		}
		case "countdown": {
			let i = un(t, !1);
			return {
				...r,
				schema: [{
					name: "seconds",
					selector: { number: {
						min: 1,
						max: 86400,
						mode: "box",
						unit_of_measurement: "s"
					} }
				}, ...i.schema],
				data: {
					seconds: t.seconds ?? 30,
					...i.data
				},
				apply: (r) => n(e, {
					...t,
					seconds: Number(r.seconds ?? 30),
					...i.style(r)
				})
			};
		}
		case "spacer": return {
			...r,
			schema: [{
				name: "height",
				selector: G(0, 400, 4, "dp")
			}],
			data: { height: typeof t.size == "number" ? t.size : 24 },
			apply: (r) => n(e, {
				...t,
				size: Number(r.height ?? 24)
			})
		};
		case "divider": return {
			...r,
			schema: [
				{
					name: "thickness",
					selector: G(1, 8, 1, "dp")
				},
				{
					name: "color",
					selector: { color_rgb: {} }
				},
				{
					name: "opacity",
					selector: G(0, 100, 5, "%")
				}
			],
			data: {
				thickness: t.thickness ?? 1,
				color: an(t.color),
				opacity: t.opacity ?? 25
			},
			apply: (r) => n(e, {
				...t,
				thickness: r.thickness,
				color: on(r.color, t.color ?? "#ffffff"),
				opacity: r.opacity
			})
		};
		case "button": {
			let i = B(e, t), a = i.kind === "tel" || i.kind === "url";
			return {
				...r,
				schema: [
					{
						name: "label",
						selector: { text: {} }
					},
					{
						name: "icon",
						selector: { icon: {} }
					},
					{
						name: "color",
						selector: { color_rgb: {} }
					},
					{
						name: "text_color",
						selector: { color_rgb: {} }
					},
					{
						name: "kind",
						selector: W(pn)
					},
					...a ? [{
						name: "target",
						selector: { text: { type: i.kind === "tel" ? "tel" : "url" } }
					}] : [],
					...i.kind === "perform" || i.kind === "script" ? [{
						name: "requires_code",
						selector: { boolean: {} }
					}] : [],
					{
						name: "close_call_after",
						selector: { boolean: {} }
					},
					{
						name: "require_confirm",
						selector: { boolean: {} }
					},
					{
						name: "require_biometric",
						selector: { boolean: {} }
					}
				],
				data: {
					label: i.label,
					icon: t.icon,
					color: an(t.color),
					text_color: an(t.text_color),
					kind: i.kind,
					target: i.target,
					requires_code: i.requires_code ?? !1,
					close_call_after: i.close_call_after ?? !1,
					require_confirm: i.require_confirm ?? !1,
					require_biometric: i.require_biometric ?? !1
				},
				apply: (r) => {
					let a = r.kind, o = {
						...i,
						kind: a,
						label: r.label ?? "",
						target: a === "tel" || a === "url" ? r.target ?? "" : void 0,
						perform: a === "perform" ? i.perform : void 0,
						script: a === "script" ? i.script : void 0,
						requires_code: a === "perform" || a === "script" ? !!r.requires_code : void 0,
						close_call_after: !!r.close_call_after,
						require_confirm: !!r.require_confirm,
						require_biometric: !!r.require_biometric
					}, s = {
						...t,
						icon: r.icon || void 0,
						color: on(r.color, t.color ?? "#2e7d32"),
						text_color: on(r.text_color, t.text_color ?? "#ffffff")
					};
					return n(cn(e, o), s);
				}
			};
		}
	}
}, hn = (e, t, n) => {
	let r = typeof n?.perform_action == "string" ? n.perform_action : "", i = r ? {
		perform_action: r,
		...n?.target && Object.keys(n.target).length ? { target: n.target } : {},
		...n?.data && Object.keys(n.data).length ? { data: n.data } : {}
	} : void 0;
	return cn(e, {
		...B(e, t),
		perform: i
	});
}, gn = (e, t, n) => cn(e, {
	...B(e, t),
	script: n || void 0
}), _n = (e, t, n) => {
	let r = z(e, t), i = t.type === "stream" ? t.camera_entity : r?.kind === "snapshot" ? r.entity_id : void 0;
	return {
		labels: dn,
		helpers: { dim: "Garde les textes lisibles sur l'image." },
		schema: [
			{
				name: "type",
				selector: W([
					["snapshot", "Photo"],
					["stream", "Vidéo en direct"],
					["image", "Image"]
				])
			},
			...t.type === "image" ? [{
				name: "image_entity",
				selector: { entity: { filter: { domain: "image" } } }
			}, {
				name: "url",
				selector: { text: { type: "url" } }
			}] : [{
				name: "camera",
				selector: rn
			}],
			...t.type === "stream" ? [{
				name: "muted",
				selector: { boolean: {} }
			}] : [],
			{
				name: "dim",
				selector: G(0, 80, 5, "%")
			}
		],
		data: {
			type: t.type,
			camera: i,
			image_entity: t.image_entity,
			url: t.url,
			muted: t.muted ?? !0,
			dim: t.dim ?? 25
		},
		apply: (r) => {
			if (r.type !== t.type) {
				let t = ft(r.type);
				return n({
					...e,
					data_sources: [...e.data_sources, ...t.sources]
				}, {
					...t.background,
					dim: r.dim
				});
			}
			return t.type === "snapshot" ? n(sn(e, {
				id: t.source,
				kind: "snapshot",
				entity_id: r.camera ?? ""
			}), {
				...t,
				dim: r.dim
			}) : t.type === "stream" ? n(e, {
				...t,
				camera_entity: r.camera ?? "",
				muted: !!r.muted,
				dim: r.dim
			}) : n(e, {
				type: "image",
				...r.image_entity ? { image_entity: r.image_entity } : {},
				...r.url ? { url: r.url } : {},
				dim: r.dim
			});
		}
	};
}, vn = 100, yn = 800, bn = (e, t) => {
	let n = t.type === "button" ? B(e, t)?.label : t.type === "text" || t.type === "tts" ? t.text : t.camera_entity || t.entity_id || t.image_entity || "";
	return `${R(t.type).label}${n ? ` · ${n}` : ""}`;
}, xn = (e, t) => {
	let n = e.findIndex((e) => {
		let n = e.getBoundingClientRect();
		return t.clientY < n.top + n.height / 2;
	});
	return n < 0 ? e.length : n;
}, Sn = (e) => [...e].filter((e) => !e.classList.contains("ghost")), Cn = (e, t) => {
	let n = e.getBoundingClientRect();
	return t.clientX >= n.left && t.clientX <= n.right && t.clientY >= n.top && t.clientY <= n.bottom;
}, wn = class extends E {
	static {
		this.properties = {
			hass: { attribute: !1 },
			definition: { attribute: !1 },
			devices: { attribute: !1 },
			model: { attribute: !1 },
			phone: {},
			_screen: { state: !0 },
			_orientation: { state: !0 },
			_selection: { state: !0 },
			_room: { state: !0 },
			_plan: { state: !0 },
			_history: { state: !0 },
			_status: { state: !0 }
		};
	}
	constructor() {
		super(), this._undo = [], this._redo = [], this._lastKey = "", this._lastAt = 0, this._drag = null, this._resize = new ResizeObserver(([e]) => {
			let { width: t, height: n } = e.contentRect;
			(t !== this._room.width || n !== this._room.height) && (this._room = {
				width: t,
				height: n
			});
		}), this._putElement = (e, t) => this._putLayout(e, rt(this._layoutOf(e), t.id, t)), this._putBackground = (e, t) => this._putLayout(e, {
			...this._layoutOf(e),
			background: t
		}), this._screen = "ringing", this._orientation = "portrait", this._selection = null, this._room = {
			width: 0,
			height: 0
		}, this._plan = null, this._history = [0, 0], this._status = "";
	}
	disconnectedCallback() {
		super.disconnectedCallback(), this._resize.disconnect();
	}
	firstUpdated() {
		this._resize.observe(this.renderRoot.querySelector(".fit"));
	}
	willUpdate(e) {
		if ((e.has("definition") || e.has("_screen") || e.has("_orientation")) && this._selection) {
			let { kind: e, id: t } = this._selection, n = this._layout();
			e === "zone" || (e === "background" ? n.background : e === "row" ? F(n, t) : I(n, t)) || (this._selection = null);
		}
	}
	_layout() {
		return Nt(this.definition, this._screen, this._orientation).layout;
	}
	get _editable() {
		return !Nt(this.definition, this._screen, this._orientation).automatic;
	}
	_putLayout(e, t) {
		let n = e.screens[this._screen], r = P(n), i = this._orientation === "landscape" && r.landscape ? "landscape" : "portrait";
		return {
			...e,
			screens: {
				...e.screens,
				[this._screen]: He(n, {
					...r,
					[i]: t
				})
			}
		};
	}
	_layoutOf(e) {
		return Nt(e, this._screen, this._orientation).layout;
	}
	_change(e, t, n = "") {
		let r = Date.now();
		(t !== this._lastKey || r - this._lastAt > yn) && (this._undo.push(JSON.stringify(this.definition)), this._undo.length > vn && this._undo.shift(), this._redo = []), this._lastKey = t, this._lastAt = r, this._emit(gt(e)), n && (this._status = n);
	}
	_emit(e) {
		this._history = [this._undo.length, this._redo.length], this.dispatchEvent(new CustomEvent("cb-definition-changed", {
			detail: e,
			bubbles: !0,
			composed: !0
		}));
	}
	_restore(e, t) {
		let n = e.pop();
		n && (t.push(JSON.stringify(this.definition)), this._lastKey = "", this._emit(JSON.parse(n)));
	}
	_select(e, t) {
		this._selection = {
			kind: e,
			id: t
		};
	}
	_create(e, t) {
		let n = dt(t);
		return {
			d: {
				...e,
				data_sources: [...e.data_sources, ...n.sources],
				actions: [...e.actions, ...n.actions]
			},
			element: n.element
		};
	}
	_addBackground(e = "snapshot") {
		if (!this._layout().background) {
			let t = ft(e), n = {
				...this.definition,
				data_sources: [...this.definition.data_sources, ...t.sources]
			};
			this._change(this._putBackground(n, t.background), "background", "Fond ajouté");
		}
		this._select("background", "background");
	}
	_drop(e, t) {
		if (t.kind === "new" && t.type === "background") return this._addBackground();
		let n = this.definition, r = this._layout();
		if (t.kind === "row") {
			if (e.kind !== "zone") return;
			this._change(this._putLayout(n, Ye(r, t.id, e.zone, e.index)), `row${Date.now()}`, "Ligne déplacée"), this._select("row", t.id);
			return;
		}
		let i;
		if (t.kind === "new") {
			let e = this._create(n, t.type);
			n = e.d, i = e.element;
		} else i = t.id;
		try {
			r = e.kind === "zone" ? Ke(r, e.zone, e.index, i) : e.kind === "col" ? qe(r, e.row, e.index, i) : Je(r, e.row, e.col, i);
		} catch (e) {
			this._status = e.message;
			return;
		}
		let a = typeof i == "string" ? i : i.id, o = typeof i == "string" ? "Bloc déplacé" : `${R(i.type).label} added`;
		this._change(this._putLayout(n, r), `drop${Date.now()}`, o), this._select("block", a);
	}
	_addToZone(e) {
		if (!this._editable) return void (this._status = "Personnaliser le paysage pour le modifier");
		if (e === "background") return this._addBackground();
		let t = this._layout(), n = this._selection, r = n?.kind === "zone" ? n.id : n?.kind === "row" ? F(t, n.id)?.zone ?? "middle" : n?.kind === "block" ? I(t, n.id)?.zone ?? "middle" : "middle";
		this._drop({
			kind: "zone",
			zone: r,
			index: t.zones[r].length
		}, {
			kind: "new",
			type: e
		});
	}
	_layoutChange(e, t, n = "") {
		this._change(this._putLayout(this.definition, e), t, n);
	}
	_rowAction(e, t) {
		let n = this._layout();
		switch (e) {
			case "select": return this._select("row", t);
			case "up":
			case "down": return this._layoutChange(Xe(n, t, e === "up" ? -1 : 1), `rowmove${Date.now()}`);
			case "duplicate": {
				let e = $e(n, t);
				return this._change(this._ownCopies(this._putLayout(this.definition, e.layout), e.row.columns), "rowdup", "Ligne dupliquée"), this._select("row", e.row.id);
			}
			case "delete": this._layoutChange(Qe(n, t), `rowdel${Date.now()}`, "Ligne supprimée. Annulation possible."), this._selection = null;
		}
	}
	_ownCopies(e, t) {
		let n = e;
		for (let e of t) {
			if (!e) continue;
			let t = e, r = n.data_sources.find((t) => t.id === e.source);
			if (r) {
				let e = {
					...structuredClone(r),
					id: M(`${r.kind}_`)
				};
				n = {
					...n,
					data_sources: [...n.data_sources, e]
				}, t = {
					...t,
					source: e.id
				};
			}
			let i = n.actions.find((t) => t.id === e.action_id);
			if (i) {
				let e = {
					...structuredClone(i),
					id: M("action_")
				};
				n = {
					...n,
					actions: [...n.actions, e]
				}, t = {
					...t,
					action_id: e.id
				};
			}
			n = this._putElement(n, t);
		}
		return n;
	}
	_blockAction(e) {
		let t = this._selection;
		if (t?.kind !== "block") return;
		let n = this._layout(), r = I(n, t.id);
		if (r) switch (e) {
			case "left":
			case "right": return this._layoutChange(it(n, t.id, e === "left" ? -1 : 1), `blockmove${Date.now()}`);
			case "duplicate": {
				let e = at(r.element), t = Ke(n, r.zone, r.index + 1, e);
				return this._change(this._ownCopies(this._putLayout(this.definition, t), [e]), "dup", "Bloc dupliqué"), this._select("block", e.id);
			}
			case "delete": this._layoutChange(nt(n, t.id), `del${Date.now()}`, `${R(r.element.type).label} supprimé, sa colonne est vide. Annulation possible.`), this._selection = null;
		}
	}
	_landscape(e) {
		let t = this.definition.screens[this._screen], n = P(t), r = He(t, e ? ot(n) : {
			...n,
			landscape: null
		});
		this._change({
			...this.definition,
			screens: {
				...this.definition.screens,
				[this._screen]: r
			}
		}, "landscape", e ? "Paysage créé depuis le portrait" : "Paysage de nouveau automatique"), this._selection = null;
	}
	_onClick(e) {
		let t = e.target, n = (e) => t.closest(e), r = n("[data-new]");
		if (r) return this._addToZone(r.dataset.new);
		let i = n("[data-rowact]");
		if (i) {
			let [e, t] = i.dataset.rowact.split(":");
			return this._rowAction(e, t);
		}
		let a = n("[data-sel]");
		if (a) {
			let [e, t] = a.dataset.sel.split(":");
			return this._select(e, t);
		}
		if (!this._editable || !t.closest(".screen")) return;
		let o = n("[data-blk]");
		if (o) return this._select("block", o.dataset.blk);
		let s = n("[data-slot]");
		if (s) return this._select("row", s.dataset.slot.split(":")[0]);
		let c = n("[data-row]");
		if (c) return this._select("row", c.dataset.row);
		let l = n("[data-zone]");
		if (l) return this._select("zone", l.dataset.zone);
		this._select("background", "background");
	}
	_onKeyDown(e) {
		let t = /INPUT|TEXTAREA|SELECT/.test(e.composedPath()[0]?.tagName ?? "");
		if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !t) {
			e.preventDefault(), e.shiftKey ? this._restore(this._redo, this._undo) : this._restore(this._undo, this._redo);
			return;
		}
		let n = e.target;
		(e.key === "Enter" || e.key === " ") && (n.dataset.blk || n.dataset.slot) && (e.preventDefault(), n.dataset.blk ? this._select("block", n.dataset.blk) : this._select("row", n.dataset.slot.split(":")[0])), (e.key === "Delete" || e.key === "Backspace") && !t && this._selection?.kind === "block" && this._editable && this._blockAction("delete");
	}
	_onDragStart(e) {
		let t = e.target, n = (e) => t.closest(e), r = n("[data-new]"), i = n("[data-blk]"), a = n("[data-rowdrag]"), o = n("[data-ldrag]");
		if (r || i || a || o) {
			if (!this._editable) e.preventDefault(), this._status = "Personnaliser le paysage pour le modifier";
			else {
				if (r) this._drag = {
					kind: "new",
					type: r.dataset.new
				};
				else if (a) this._drag = {
					kind: "row",
					id: a.dataset.rowdrag
				};
				else if (o) {
					let [e, t] = o.dataset.ldrag.split(":");
					this._drag = e === "row" ? {
						kind: "row",
						id: t
					} : {
						kind: "move",
						id: t
					}, requestAnimationFrame(() => o.closest("li")?.classList.add("dragsrc"));
				} else this._drag = {
					kind: "move",
					id: i.dataset.blk
				};
				e.dataTransfer.effectAllowed = "move", e.dataTransfer.setData("text/plain", "block"), requestAnimationFrame(() => this.toggleAttribute("dragging", !0));
			}
		}
	}
	_onDragEnd() {
		this._drag = null, this._plan = null, this.toggleAttribute("dragging", !1), this.renderRoot.querySelectorAll(".over, .dragsrc").forEach((e) => e.classList.remove("over", "dragsrc"));
	}
	_planFor(e) {
		let t = this._drag, n = e.target, r = this.renderRoot.querySelector(".layers");
		if (!r.contains(n) || t.kind === "new" && t.type === "background") return null;
		let i = r.querySelector(".ghost");
		if (i && Cn(i, e)) return this._plan;
		let a = n.closest("[data-zoneli]");
		if (!a) return null;
		let o = a.dataset.zoneli, s = {
			kind: "zone",
			zone: o,
			index: xn(Sn(a.querySelectorAll(":scope > ul > [data-rowli]")), e)
		};
		if (t.kind === "row") return s;
		let c = n.closest("[data-lslot]");
		if (c) {
			let [e, t] = c.dataset.lslot.split(":");
			return {
				kind: "slot",
				row: e,
				col: Number(t)
			};
		}
		let l = this._layout(), u = (e, n) => {
			let r = F(l, e.dataset.rowli).row, i = t.kind === "move" && r.columns.some((e) => e?.id === t.id);
			return r.columns.length >= 4 && !i ? null : {
				kind: "col",
				row: r.id,
				index: n
			};
		}, d = n.closest("[data-rowli] > ul");
		if (d) return u(d.parentElement, xn(Sn(d.children), e));
		let f = n.closest("[data-rowli] > button");
		if (f) {
			let t = f.parentElement, n = f.getBoundingClientRect();
			return e.clientY < n.top + n.height / 2 ? {
				kind: "zone",
				zone: o,
				index: Number(t.dataset.index)
			} : u(t, 0);
		}
		return n.closest("[data-zoneli] > button") ? {
			kind: "zone",
			zone: o,
			index: 0
		} : s;
	}
	_phoneTarget(e) {
		let t = e.target.closest("[data-dz],[data-slot]");
		return !t || this._drag?.kind === "row" && t.dataset.slot ? null : t;
	}
	_onDragOver(e) {
		if (!this._drag) return;
		let t = this._planFor(e);
		if (JSON.stringify(t) !== JSON.stringify(this._plan) && (this._plan = t), t) return e.preventDefault();
		let n = this._phoneTarget(e), r = !!e.target.closest(".screen");
		(n || r && this._drag.kind === "new" && this._drag.type === "background") && e.preventDefault(), this.renderRoot.querySelectorAll(".over").forEach((e) => e !== n && e.classList.remove("over")), n?.classList.add("over");
	}
	_onDrop(e) {
		let t = this._drag;
		if (!t) return;
		e.preventDefault();
		let n = this._plan;
		if (this._onDragEnd(), n) return this._drop(n, t);
		if (t.kind === "new" && t.type === "background") return this._addBackground();
		let r = this._phoneTarget(e);
		if (r) {
			if (r.dataset.dz) {
				let [e, n] = r.dataset.dz.split(":");
				this._drop({
					kind: "zone",
					zone: e,
					index: Number(n)
				}, t);
			} else {
				let [e, n] = r.dataset.slot.split(":");
				this._drop({
					kind: "slot",
					row: e,
					col: Number(n)
				}, t);
			}
		}
	}
	render() {
		let e = this._editable, [t, n] = this._history, r = this._orientation === "landscape";
		return x`
      <div
        class="designer"
        @click=${this._onClick}
        @keydown=${this._onKeyDown}
        @dragstart=${this._onDragStart}
        @dragend=${this._onDragEnd}
        @dragover=${this._onDragOver}
        @drop=${this._onDrop}
      >
        <section class="col palette" aria-label="Blocs">
          <h3>Blocs</h3>
          <p class="hint">Glisser un bloc dans le téléphone ou dans Calques, ou cliquer pour l'ajouter.</p>
          <div class="blocks">
            ${st.map((e) => x`<button class="pblock" draggable="true" data-new=${e.type}><ha-icon icon=${e.icon}></ha-icon>${e.label}</button>`)}
            <button class="pblock" draggable="true" data-new="background"><ha-icon icon="mdi:image-area"></ha-icon>Fond</button>
          </div>
        </section>

        <section class="col stage" aria-label="Téléphone">
          <div class="toolbar">
            <div class="seg" role="group" aria-label="Écran">
              ${["ringing", "active"].map((e) => x`<button aria-pressed=${this._screen === e} @click=${() => this._screen = e}>${e === "ringing" ? "Sonnerie" : "Appel en cours"}</button>`)}
            </div>
            <div class="seg" role="group" aria-label="Orientation">
              ${["portrait", "landscape"].map((e) => x`<button aria-pressed=${this._orientation === e} @click=${() => this._orientation = e}>${e === "portrait" ? "Portrait" : "Paysage"}</button>`)}
            </div>
            <cb-phone-picker .hass=${this.hass} .devices=${this.devices} .value=${this.phone}></cb-phone-picker>
            <div class="seg">
              <button ?disabled=${!t} title="Annuler (Ctrl+Z)" aria-label="Annuler" @click=${() => this._restore(this._undo, this._redo)}>
                <ha-icon icon="mdi:undo"></ha-icon>
              </button>
              <button ?disabled=${!n} title="Rétablir (Ctrl+Maj+Z)" aria-label="Rétablir" @click=${() => this._restore(this._redo, this._undo)}>
                <ha-icon icon="mdi:redo"></ha-icon>
              </button>
            </div>
          </div>
          ${r ? x`<div class="banner">
                ${e ? x`<span>Disposition paysage personnalisée.</span><button @click=${() => this._landscape(!1)}>Revenir à l'automatique</button>` : x`<span>Automatique : fond en plein écran, zones du portrait dans une colonne à côté.</span>
                      <button class="primary" @click=${() => this._landscape(!0)}>Personnaliser le paysage</button>`}
              </div>` : C}
          <div class="fit">
            ${this.model && this._room.width ? Xt({
			hass: this.hass,
			definition: this.definition,
			model: this.model,
			screen: this._screen,
			orientation: this._orientation,
			room: this._room,
			editable: !0,
			selection: this._selection
		}) : C}
          </div>
          <div class="caption">${this.model?.name} · ${r ? this.model?.screen.height_dp : this.model?.screen.width_dp}×${r ? this.model?.screen.width_dp : this.model?.screen.height_dp} dp</div>
        </section>

        <section class="col props" aria-label="Propriétés">
          <h3>Propriétés</h3>
          ${this._renderProperties()}
        </section>

        <section class="col" aria-label="Calques">
          <h3>Calques</h3>
          ${this._renderLayers()}
        </section>
        <div class="sr" role="status" aria-live="polite">${this._status}</div>
      </div>
    `;
	}
	_renderProperties() {
		if (!this._editable) return x`<p class="hint">The automatic landscape layout comes from the portrait one. Choose "Personnaliser le paysage" to change it.</p>`;
		let e = this._layout(), t = this._selection;
		if (t?.kind === "background") {
			let t = e.background;
			if (!t) return x`<p class="hint"><b>Fond</b> · plein écran derrière les zones, image entière entourée d'une copie floue.</p>
          <div class="acts">
            ${ct.map(([e, t]) => x`<button @click=${() => this._addBackground(e)}>${t}</button>`)}
          </div>`;
			let n = _n(this.definition, t, this._putBackground);
			return x`<p class="hint"><b>Fond</b> · plein écran derrière les zones, image entière entourée d'une copie floue.</p>
        ${k(this.hass, n.schema, n.data, n.labels, (e) => this._change(n.apply(e), "background"), n.helpers)}
        <div class="acts">
          <button class="danger" @click=${() => this._change(this._putBackground(this.definition, null), "background", "Fond retiré")}>
            Retirer le fond
          </button>
        </div>`;
		}
		if (t?.kind === "zone") {
			let n = t.id, r = {
				top: "sous le nom de l'appel",
				middle: "centré dans l'espace libre, défile si besoin",
				bottom: "au-dessus des boutons de réponse"
			}[n];
			return x`<p class="hint"><b>Zone ${H[n].toLowerCase()}</b> · ${r}. ${e.zones[n].length} ligne(s).</p>
        <h4>Ajouter une ligne vide</h4>
        <div class="acts">
          ${[
				1,
				2,
				3,
				4
			].map((t) => x`<button
              @click=${() => {
				let r = Ze(e, n, t);
				this._layoutChange(r.layout, `addrow${Date.now()}`, "Ligne vide ajoutée"), this._select("row", r.row.id);
			}}
            >
              ${t} colonne${t > 1 ? "s" : ""}
            </button>`)}
        </div>`;
		}
		if (t?.kind === "row") {
			let n = F(e, t.id);
			if (!n) return x``;
			let r = n.row.columns.filter((e) => e).length, i = [
				{
					name: "zone",
					selector: { select: {
						mode: "dropdown",
						options: j.map((e) => ({
							value: e,
							label: H[e]
						}))
					} }
				},
				{
					name: "columns",
					selector: { select: {
						mode: "dropdown",
						options: [
							1,
							2,
							3,
							4
						].map((e) => ({
							value: String(e),
							label: String(e),
							disabled: e < r
						}))
					} }
				},
				{
					name: "valign",
					selector: { select: {
						mode: "dropdown",
						options: [
							{
								value: "top",
								label: "Haut"
							},
							{
								value: "center",
								label: "Centre"
							},
							{
								value: "bottom",
								label: "Bas"
							}
						]
					} }
				}
			], a = {
				zone: n.zone,
				columns: String(n.row.columns.length),
				valign: n.row.valign
			};
			return x`<p class="hint"><b>Ligne ${n.index + 1}</b> · zone ${H[n.zone].toLowerCase()}</p>
        ${k(this.hass, i, a, {
				zone: "Zone",
				columns: "Colonnes",
				valign: "Alignement des blocs"
			}, (t) => {
				let r = e;
				t.zone !== n.zone && (r = Ye(r, n.row.id, t.zone, r.zones[t.zone].length)), Number(t.columns) !== n.row.columns.length && (r = tt(r, n.row.id, Number(t.columns))), t.valign !== n.row.valign && (r = et(r, n.row.id, { valign: t.valign })), this._layoutChange(r, `row:${n.row.id}`);
			}, { columns: "Moins de colonnes que de blocs : déplacer ou supprimer des blocs d'abord." })}
        <div class="acts">
          <button @click=${() => this._rowAction("up", n.row.id)}>Monter</button>
          <button @click=${() => this._rowAction("down", n.row.id)}>Descendre</button>
          <button @click=${() => this._rowAction("duplicate", n.row.id)}>Dupliquer</button>
          <button class="danger" @click=${() => this._rowAction("delete", n.row.id)}>Supprimer la ligne</button>
        </div>`;
		}
		let n = t?.kind === "block" ? I(e, t.id) : null;
		if (!n) return x`<p class="hint">Sélectionner un bloc, une ligne ou une zone dans le téléphone ou dans Calques.</p>
        <div class="acts"><button @click=${() => this._select("background", "background")}>${e.background ? "Modifier" : "Ajouter"} le fond</button></div>`;
		let r = n.element, i = mn(this.definition, r, this._putElement), a = r.type === "button" ? B(this.definition, r) : void 0;
		return x`
      <p class="hint"><b>${R(r.type).label}</b> · ${H[n.zone]} · ligne ${n.index + 1}, colonne ${n.column + 1}</p>
      ${k(this.hass, i.schema, i.data, i.labels, (e) => this._change(i.apply(e), `block:${r.id}`), i.helpers)}
      ${a?.kind === "perform" ? x`<h4>Action</h4>
            <p class="hint">
              L'action Home Assistant exécutée par le bouton, avec les droits de l'utilisateur du téléphone, comme
              « Exécuter une action » sur un tableau de bord. Pour plusieurs étapes, utiliser un script.
            </p>
            ${A(this.hass, { ui_action: { actions: ["perform-action"] } }, {
			action: "perform-action",
			...a.perform ?? { perform_action: "" }
		}, (e) => this._change(hn(this.definition, r, e), `perform:${r.id}`))}` : C}
      ${a?.kind === "script" ? x`<h4>Script</h4>
            <p class="hint">
              Le script Home Assistant lancé par le bouton, avec les droits de l'utilisateur du téléphone. Il
              reçoit les variables <code>code</code> (saisi dans l'app) et <code>call</code>.
              <a href="/config/script/edit/new" target="_blank" rel="noreferrer">Créer un script</a>
            </p>
            ${A(this.hass, { entity: { domain: "script" } }, a.script ?? "", (e) => this._change(gn(this.definition, r, e), `script:${r.id}`))}` : C}
      <h4>Position</h4>
      ${k(this.hass, [{
			name: "span",
			selector: { select: {
				mode: "dropdown",
				options: [
					1,
					2,
					3
				].map((e) => ({
					value: String(e),
					label: `${e}×`
				}))
			} }
		}], { span: String(r.span ?? 1) }, { span: "Largeur dans la ligne" }, (e) => this._change(this._putElement(this.definition, {
			...r,
			span: Number(e.span)
		}), `span:${r.id}`))}
      <div class="acts">
        <button @click=${() => this._blockAction("left")}><ha-icon icon="mdi:arrow-left"></ha-icon>Gauche</button>
        <button @click=${() => this._blockAction("right")}>Droite<ha-icon icon="mdi:arrow-right"></ha-icon></button>
        <button @click=${() => this._select("row", n.row.id)}>Réglages de la ligne</button>
      </div>
      <div class="acts">
        <button @click=${() => this._blockAction("duplicate")}>Dupliquer</button>
        <button class="danger" @click=${() => this._blockAction("delete")}>Supprimer</button>
      </div>
    `;
	}
	_layerButton(e, t, n, r, i) {
		return x`<button
      data-sel="${e}:${t}"
      aria-current=${this._selection?.kind === e && this._selection.id === t ? "true" : "false"}
      ?disabled=${!this._editable}
      draggable=${i && this._editable ? "true" : "false"}
      data-ldrag=${i ? `${e}:${t}` : C}
    >
      <ha-icon icon=${n}></ha-icon><span>${r}</span>
    </button>`;
	}
	_ghost() {
		let e = this._drag, t = this._plan, n = (e, t) => x`<button tabindex="-1"><ha-icon icon=${e}></ha-icon><span>${t}</span></button>`;
		if (e?.kind === "row") {
			let t = F(this._layout(), e.id)?.row;
			return x`<li class="ghost">${n("mdi:table-row", `Ligne · ${t?.columns.length ?? 1} colonne(s)`)}</li>`;
		}
		let r = e?.kind === "move" ? I(this._layout(), e.id)?.element : void 0, [i, a] = r ? [R(r.type).icon, bn(this.definition, r)] : e?.kind === "new" && e.type !== "background" ? [R(e.type).icon, R(e.type).label] : ["mdi:help", ""];
		return t?.kind === "zone" ? x`<li class="ghost">${n("mdi:table-row", "Nouvelle ligne · 1 colonne")}<ul><li>${n(i, a)}</li></ul></li>` : x`<li class="ghost">${n(i, a)}</li>`;
	}
	_renderLayers() {
		let e = this._layout(), t = this.definition, n = this._plan, r = this._ghost(), i = e.background ? `Fond · ${ct.find(([t]) => t === e.background.type)[1]}` : "";
		return x`<ul class="layers">
      ${this._editable ? C : x`<li class="muted">Paysage automatique : les calques sont ceux du portrait.</li>`}
      ${e.background ? x`<li>${this._layerButton("background", "background", "mdi:image-area", i, !1)}</li>` : C}
      ${j.map((i) => {
			let a = e.zones[i].map((e, a) => {
				let o = e.columns.map((i, a) => i ? x`<li data-blockli=${i.id}>${this._layerButton("block", i.id, R(i.type).icon, bn(t, i), !0)}</li>` : n?.kind === "slot" && n.row === e.id && n.col === a ? x`<li class="ghost-fill" data-lslot="${e.id}:${a}">${r}</li>` : x`<li class="muted" data-lslot="${e.id}:${a}">Colonne vide</li>`);
				return n?.kind === "col" && n.row === e.id && o.splice(n.index, 0, r), x`<li data-rowli=${e.id} data-zone=${i} data-index=${a}>
            ${this._layerButton("row", e.id, "mdi:table-row", `Ligne ${a + 1} · ${e.columns.length} colonne${e.columns.length > 1 ? "s" : ""}`, !0)}
            <ul>${o}</ul>
          </li>`;
			});
			return n?.kind === "zone" && n.zone === i && a.splice(n.index, 0, r), x`<li data-zoneli=${i}>
          ${this._layerButton("zone", i, "mdi:view-split-horizontal", `Zone ${H[i].toLowerCase()}`, !1)}
          <ul>${a.length ? a : x`<li class="muted" data-emptyzone=${i}>Aucune ligne</li>`}</ul>
        </li>`;
		})}
    </ul>`;
	}
	static {
		this.styles = [Zt, o`
      :host {
        display: block;
        height: 100%;
        min-height: 0;
      }
      .designer {
        display: grid;
        grid-template-columns: minmax(150px, 180px) minmax(320px, 1fr) minmax(260px, 320px) minmax(220px, 260px);
        gap: 12px;
        height: 100%;
        min-height: 0;
      }
      .col {
        min-height: 0;
        overflow: auto;
        background: var(--card-background-color);
        border: 1px solid var(--divider-color);
        border-radius: 12px;
        padding: 12px;
      }
      h3 {
        margin: 0 0 8px;
        font-size: 15px;
        font-weight: 500;
      }
      h4 {
        margin: 16px 0 6px;
        font-size: 14px;
        font-weight: 500;
      }
      .hint {
        color: var(--secondary-text-color);
        font-size: 13px;
        margin: 0 0 10px;
      }
      button {
        font: inherit;
        font-size: 13px;
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 6px 10px;
        border-radius: 8px;
        border: 1px solid var(--divider-color);
        background: var(--card-background-color);
        color: var(--primary-text-color);
        cursor: pointer;
        --mdc-icon-size: 18px;
      }
      button:hover:not(:disabled) {
        border-color: var(--primary-color);
      }
      button:disabled {
        opacity: 0.5;
        cursor: default;
      }
      button:focus-visible {
        outline: 2px solid var(--primary-color);
        outline-offset: 1px;
      }
      button.primary {
        background: var(--primary-color);
        border-color: var(--primary-color);
        color: var(--text-primary-color, #fff);
      }
      button.danger {
        color: var(--error-color);
      }
      .blocks {
        display: grid;
        gap: 6px;
      }
      .pblock {
        justify-content: flex-start;
        cursor: grab;
      }
      .stage {
        display: flex;
        flex-direction: column;
        gap: 10px;
        overflow: hidden;
      }
      .toolbar {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        align-items: center;
      }
      .seg {
        display: inline-flex;
      }
      .seg button {
        border-radius: 0;
      }
      .seg button:first-child {
        border-radius: 8px 0 0 8px;
      }
      .seg button:last-child {
        border-radius: 0 8px 8px 0;
      }
      .seg button + button {
        border-left-width: 0;
      }
      .seg button[aria-pressed="true"] {
        background: var(--primary-color);
        border-color: var(--primary-color);
        color: var(--text-primary-color, #fff);
      }
      .banner {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        align-items: center;
        justify-content: space-between;
        font-size: 13px;
        padding: 8px 10px;
        border-radius: 8px;
        background: var(--secondary-background-color);
      }
      .fit {
        flex: 1;
        min-height: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        overflow: hidden;
      }
      .caption {
        text-align: center;
        font-size: 12px;
        color: var(--secondary-text-color);
      }
      .acts {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        margin-top: 10px;
      }
      .layers,
      .layers ul {
        list-style: none;
        margin: 0;
        padding: 0;
      }
      .layers ul {
        padding-left: 14px;
      }
      .layers li {
        margin: 2px 0;
      }
      .layers button {
        width: 100%;
        justify-content: flex-start;
        border-color: transparent;
        padding: 4px 6px;
        text-align: left;
      }
      .layers button span {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .layers button[aria-current="true"] {
        border-color: var(--primary-color);
        background: rgba(var(--rgb-primary-color, 3, 169, 244), 0.12);
      }
      .layers button[draggable="true"] {
        cursor: grab;
      }
      .layers .muted {
        color: var(--secondary-text-color);
        font-size: 12px;
        padding: 3px 6px;
      }
      .layers .ghost,
      .layers .ghost-fill > .ghost {
        opacity: 0.5;
        pointer-events: none;
      }
      .layers .ghost button {
        border: 1px dashed var(--primary-color);
      }
      .layers .dragsrc {
        opacity: 0.4;
      }
      :host([dragging]) .slot {
        background: rgba(79, 195, 247, 0.12);
      }
      :host([dragging]) .dz {
        height: 14px;
        background: rgba(79, 195, 247, 0.15);
      }
      :host([dragging]) .dz.over {
        height: 26px;
        background: rgba(79, 195, 247, 0.55);
      }
      .sr {
        position: absolute;
        width: 1px;
        height: 1px;
        overflow: hidden;
        clip: rect(0 0 0 0);
      }
    `];
	}
};
customElements.define("cb-designer", wn);
// src/presets.ts
var q = {
	doorbell: {
		label: "Sonnette",
		icon: "mdi:doorbell-video",
		priority: "high",
		description: "Caméra en direct, ouvrir la porte."
	},
	gate: {
		label: "Portail / accès",
		icon: "mdi:gate",
		priority: "normal",
		description: "Caméra en direct, ouvrir le portail."
	},
	delivery: {
		label: "Livraison",
		icon: "mdi:package-variant",
		priority: "normal",
		description: "Photo de la caméra et un message."
	},
	person: {
		label: "Personne / véhicule détecté",
		icon: "mdi:account-eye",
		priority: "normal",
		description: "Caméra en direct de la détection."
	},
	intrusion: {
		label: "Alarme intrusion",
		icon: "mdi:shield-alert",
		priority: "critical",
		description: "Caméra en direct, prise en charge, désarmement par code."
	},
	sos: {
		label: "SOS / assistance",
		icon: "mdi:account-alert",
		priority: "critical",
		description: "Grande alerte, prise en charge."
	},
	fire: {
		label: "Feu / fumée",
		icon: "mdi:fire-alert",
		priority: "critical",
		description: "Grande alerte, prise en charge."
	},
	gas: {
		label: "Gaz / CO",
		icon: "mdi:molecule-co",
		priority: "critical",
		description: "Grande alerte, prise en charge."
	},
	flood: {
		label: "Fuite d'eau",
		icon: "mdi:water-alert",
		priority: "high",
		description: "Grande alerte, prise en charge."
	},
	fault: {
		label: "Panne critique",
		icon: "mdi:alert-octagon",
		priority: "high",
		description: "Alerte avec l'état d'une entité."
	},
	custom: {
		label: "Personnalisé",
		icon: "mdi:phone-ring",
		priority: "normal",
		description: "Un écran simple à composer soi-même."
	}
}, Tn = [
	["critical", "Critique"],
	["high", "Urgente"],
	["normal", "Normale"]
], En = class {
	constructor() {
		this.sources = [], this.actions = [];
	}
	block(e, t = {}) {
		let n = dt(e);
		return this.sources.push(...n.sources), this.actions.push(...n.actions), {
			...n.element,
			...t
		};
	}
	button(e, t, n, r) {
		let i = this.block("button", {
			icon: t,
			color: n
		}), a = this.actions.findIndex((e) => e.id === i.action_id);
		return this.actions[a] = {
			...this.actions[a],
			label: e,
			...r
		}, i;
	}
	background(e) {
		let t = ft(e);
		return this.sources.push(...t.sources), t.background;
	}
	layout(e, t = null) {
		let n = Ve();
		n.background = t;
		for (let [t, r] of Object.entries(e)) n.zones[t] = r.map((e) => Be(e));
		return n;
	}
}, J = (e, t, n, r = "#ffffff", i = 500) => e.block("text", {
	text: t,
	size: n,
	color: r,
	weight: i
}), Dn = (e, t) => {
	let n = new En(), r = () => t ? [[n.button(t, "mdi:door-open", "#2e7d32", {
		kind: "perform",
		require_biometric: !0,
		close_call_after: !0
	})]] : [];
	return {
		screens: {
			ringing: N(n.layout({
				top: [[J(n, e, "m")]],
				bottom: r()
			}, n.background("stream"))),
			active: N(n.layout({
				middle: [[n.block("stream")]],
				bottom: r()
			}))
		},
		data_sources: n.sources,
		actions: n.actions
	};
}, Y = (e, t, n) => {
	let r = new En(), i = () => [[r.button("Je m'en occupe", "mdi:hand-back-right", "#1565c0", { kind: "acknowledge" })]], a = n ? [[r.button("Désarmer", "mdi:shield-off", "#2e7d32", {
		kind: "perform",
		requires_code: !0,
		close_call_after: !0
	})]] : [];
	return {
		screens: {
			ringing: N(r.layout({
				top: [[J(r, e, "xl", "#ff8a80", 700)]],
				bottom: i()
			}, t ? r.background("stream") : null)),
			active: N(r.layout({
				top: [[J(r, e, "l", "#ff8a80", 700)]],
				middle: t ? [[r.block("stream")]] : [[r.block("entity")]],
				bottom: [...i(), ...a]
			}))
		},
		data_sources: r.sources,
		actions: r.actions
	};
}, On = () => {
	let e = new En();
	return {
		screens: {
			ringing: N(e.layout({ top: [[J(e, "Texte", "l")]] })),
			active: N(e.layout({ top: [[J(e, "Texte", "l")]] }))
		},
		data_sources: e.sources,
		actions: e.actions
	};
}, kn = {
	doorbell: () => Dn("Quelqu'un est à la porte", "Ouvrir"),
	gate: () => Dn("Quelqu'un est au portail", "Ouvrir le portail"),
	delivery: () => {
		let e = new En();
		return {
			screens: {
				ringing: N(e.layout({ top: [[J(e, "Une livraison est arrivée", "m")]] }, e.background("snapshot"))),
				active: N(e.layout({ middle: [[e.block("snapshot")]] }))
			},
			data_sources: e.sources,
			actions: e.actions
		};
	},
	person: () => Dn("Quelqu'un a été détecté", null),
	intrusion: () => Y("Intrusion détectée", !0, !0),
	sos: () => Y("Demande d'aide", !1, !1),
	fire: () => Y("Fumée détectée", !1, !1),
	gas: () => Y("Gaz détecté", !1, !1),
	flood: () => Y("Fuite d'eau", !1, !1),
	fault: () => Y("Panne critique", !1, !1),
	custom: On
}, An = (e) => ({
	id: e,
	name: "",
	enabled: !0,
	priority: "normal",
	triggers: [],
	conditions: [],
	targets: {
		device_ids: [],
		user_ids: []
	},
	ring: {
		timeout: 30,
		cooldown: 10,
		broadcast: !1,
		escalation: null
	},
	options: { automation_only: !1 },
	...On()
}), jn = (e, t, n) => {
	let r = q[t], i = e.name.trim() && (!n || e.name !== q[n].label);
	return {
		...e,
		...kn[t](),
		name: i ? e.name : r.label,
		priority: r.priority
	};
}, X = o`
  :host {
    color: var(--primary-text-color);
    font-family: var(--ha-font-family-body, Roboto, sans-serif);
    font-size: 14px;
  }

  .card {
    background: var(--card-background-color, #fff);
    border: 1px solid var(--divider-color, #e0e0e0);
    border-radius: var(--ha-card-border-radius, 12px);
    padding: 16px;
  }

  .stack {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .row {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    gap: 12px;
  }

  .row > .grow {
    flex: 1 1 200px;
  }

  .spread {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }

  h2 {
    margin: 0;
    font-size: 18px;
    font-weight: 500;
  }

  h3 {
    margin: 0;
    font-size: 15px;
    font-weight: 500;
  }

  .muted {
    color: var(--secondary-text-color);
    font-size: 13px;
  }

  .hint {
    color: var(--secondary-text-color);
    font-size: 12px;
    margin: 0;
  }

  /* Buttons ------------------------------------------------------------- */

  button {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 7px 14px;
    border: 1px solid var(--divider-color, #ccc);
    border-radius: 18px;
    background: transparent;
    color: var(--primary-text-color);
    font: inherit;
    font-size: 13px;
    font-weight: 500;
    cursor: pointer;
  }

  button:hover {
    background: var(--secondary-background-color, #f0f0f0);
  }

  button.primary {
    background: var(--primary-color);
    border-color: var(--primary-color);
    color: var(--text-primary-color, #fff);
  }

  button.danger {
    color: var(--error-color, #db4437);
  }

  button.icon {
    padding: 6px;
    border: none;
    border-radius: 50%;
  }

  button:disabled {
    opacity: 0.5;
    cursor: default;
  }

  /* Lists of editable items -------------------------------------------- */

  .item {
    border: 1px solid var(--divider-color, #e0e0e0);
    border-radius: 8px;
    padding: 12px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .item-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }

  .badge {
    display: inline-block;
    padding: 2px 8px;
    border-radius: 10px;
    background: var(--secondary-background-color, #eee);
    color: var(--secondary-text-color);
    font-size: 12px;
  }

  .badge.on {
    background: var(--primary-color);
    color: var(--text-primary-color, #fff);
  }

  .badge.warn {
    background: var(--warning-color, #ffa600);
    color: #000;
  }

  .summary-row {
    display: grid;
    grid-template-columns: 120px 1fr;
    gap: 12px;
  }

  pre {
    margin: 0;
    padding: 12px;
    border-radius: 6px;
    background: var(--secondary-background-color, #f5f5f5);
    font-family: var(--ha-font-family-code, monospace);
    font-size: 12px;
    overflow-x: auto;
  }

  ha-icon {
    --mdc-icon-size: 20px;
  }
`, Mn = (e) => e.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "") || "call", Nn = (e, t) => {
	let n = new Set(t), r = e;
	for (let t = 2; n.has(r); t++) r = `${e}_${t}`;
	return r;
}, Pn = (e) => structuredClone(e), Fn = (e) => e ? new Date(e).toLocaleString() : "—", Z = class extends E {
	static {
		this.properties = {
			hass: { attribute: !1 },
			definition: { attribute: !1 },
			devices: { attribute: !1 },
			users: { attribute: !1 },
			isNew: { type: Boolean }
		};
	}
	patch(e) {
		this.dispatchEvent(new CustomEvent("cb-definition-changed", {
			detail: {
				...this.definition,
				...e
			},
			bubbles: !0,
			composed: !0
		}));
	}
	get deviceOptions() {
		return this.devices.filter((e) => e.has_access).map((e) => [e.id, e.name]);
	}
	get userOptions() {
		let e = new Set(this.devices.filter((e) => e.has_access).map((e) => e.user_id));
		return this.users.filter((t) => e.has(t.id)).map((e) => [e.id, e.name]);
	}
	static {
		this.styles = [X];
	}
}, In = class extends Z {
	render() {
		let e = this.definition, t = e.options.automation_only ?? !1;
		return x`
      <div class="stack">
        ${k(this.hass, [{
			name: "automation_only",
			selector: { boolean: {} }
		}], { automation_only: t }, { automation_only: "Lancer cet appel uniquement depuis des automatisations" }, (t) => this.patch({ options: {
			...e.options,
			automation_only: t.automation_only ?? !1
		} }), { automation_only: "Pas de déclencheur ici : une automatisation appelle appel_maison.trigger_call." })}

        ${t ? "" : x`
              <h3>Déclencheurs</h3>
              <p class="hint">L'appel part dès qu'un déclencheur se produit et que toutes les conditions sont vraies.</p>
              ${A(this.hass, { trigger: {} }, e.triggers, (e) => this.patch({ triggers: e ?? [] }))}

              <h3>Conditions</h3>
              <p class="hint">Facultatif. Vérifiées seulement pour les déclencheurs ci-dessus.</p>
              ${A(this.hass, { condition: {} }, e.conditions, (e) => this.patch({ conditions: e ?? [] }))}
            `}

        <h3>Depuis une automatisation</h3>
        <p class="hint">
          L'appel peut aussi partir d'une automatisation ou d'un script ; les conditions ci-dessus ne
          s'appliquent alors pas.
        </p>
        <pre>action: appel_maison.trigger_call
data:
  call_id: ${e.id}
  variables: {}        # facultatif, pour les modèles
  overrides: {}        # facultatif, ex. camera_entity: camera.garage</pre>
      </div>
    `;
	}
};
customElements.define("cb-activation-section", In);
// src/editor/sections/general-section.ts
var Ln = {
	name: "Nom",
	id: "Identifiant",
	priority: "Priorité",
	enabled: "Activé"
}, Rn = {
	priority: "Critique : volume du réveil, même en silencieux. Urgente : sonnerie. Normale : vibreur seul. Chaque téléphone peut changer ses sonneries dans l'app.",
	id: "Utilisé par appel_maison.trigger_call ; non modifiable après l'enregistrement."
}, zn = class extends Z {
	_onChange(e) {
		let t = this.definition, n = e.name ?? "", r = this.isNew && t.id === Mn(t.name) && e.id === t.id;
		this.patch({
			name: n,
			id: r ? Mn(n) : e.id ?? "",
			priority: e.priority,
			enabled: e.enabled ?? !1
		});
	}
	render() {
		let e = this.definition, t = [
			{
				name: "name",
				required: !0,
				selector: { text: {} }
			},
			{
				name: "id",
				required: !0,
				disabled: !this.isNew,
				selector: { text: {} }
			},
			{
				name: "priority",
				required: !0,
				selector: { select: {
					mode: "dropdown",
					options: ze(Tn)
				} }
			},
			{
				name: "enabled",
				selector: { boolean: {} }
			}
		], n = {
			name: e.name,
			id: e.id,
			priority: e.priority,
			enabled: e.enabled
		};
		return x`${k(this.hass, t, n, Ln, (e) => this._onChange(e), Rn)}`;
	}
};
customElements.define("cb-general-section", zn);
// src/editor/recipients.ts
var Bn = (e, t) => e.all ? [] : e.device_ids.filter((e) => !t.some((t) => t.id === e && t.has_access)), Vn = (e, t) => t.some((t) => t.has_access && (e.all || e.device_ids.includes(t.id) || e.user_ids.includes(t.user_id))), Hn = (e, t) => {
	let { targets: n } = e, r = e.ring.escalation?.targets;
	return n.all === void 0 || !n.all && !n.device_ids.length && !n.user_ids.length ? null : Vn(n, t) ? Bn(n, t).length ? "Un téléphone destinataire n'est plus associé : il ne sonne pas." : r && !Vn(r, t) && (r.device_ids.length || r.user_ids.length) ? "Aucun téléphone ne reçoit l'escalade : ses destinataires n'ont pas de téléphone associé." : r && Bn(r, t).length ? "Un téléphone choisi pour l'escalade n'est plus associé : il ne sonne pas." : null : "Aucun téléphone ne reçoit cet appel : ses destinataires n'ont pas de téléphone associé.";
}, Un = (e, t) => {
	let n = e.ring.escalation, r = /* @__PURE__ */ new Set([...Bn(e.targets, t), ...n ? Bn(n.targets, t) : []]);
	if (!r.size) return e;
	let i = (e) => ({
		...e,
		device_ids: e.device_ids.filter((e) => !r.has(e))
	});
	return {
		...e,
		targets: i(e.targets),
		ring: {
			...e.ring,
			escalation: n && {
				...n,
				targets: i(n.targets)
			}
		}
	};
}, Wn = {
	recipients: "Destinataires",
	device_ids: "Téléphones",
	user_ids: "Utilisateurs (tous leurs téléphones)",
	timeout: "Durée de la sonnerie",
	cooldown: "Délai minimal entre deux appels",
	broadcast: "Continuer à sonner sur les autres téléphones après une réponse",
	escalation: "Si personne ne répond, appeler d'autres destinataires",
	escalation_device_ids: "Téléphones de l'escalade",
	escalation_user_ids: "Utilisateurs de l'escalade",
	escalation_timeout: "Durée de sonnerie de l'escalade"
}, Gn = {
	recipients: "« Tous » inclut les téléphones associés plus tard.",
	cooldown: "Les nouveaux déclenchements sont ignorés pendant ce délai après le début d'un appel."
}, Kn = class extends Z {
	_onChange(e) {
		let t = this.definition.ring;
		this.patch({
			targets: {
				all: e.recipients === void 0 ? void 0 : e.recipients === "all",
				device_ids: e.device_ids ?? [],
				user_ids: e.user_ids ?? []
			},
			ring: {
				...t,
				timeout: e.timeout,
				cooldown: e.cooldown,
				broadcast: e.broadcast ?? !1,
				escalation: e.escalation ? {
					targets: {
						all: !1,
						device_ids: e.escalation_device_ids ?? [],
						user_ids: e.escalation_user_ids ?? []
					},
					timeout: e.escalation_timeout ?? t.timeout
				} : null
			}
		});
	}
	render() {
		let { targets: e, ring: t } = this.definition, n = t.escalation, r = (e) => ({ select: {
			multiple: !0,
			mode: "list",
			options: e.map(([e, t]) => ({
				value: e,
				label: t
			}))
		} }), i = (e, t) => ({ number: {
			min: e,
			max: t,
			step: 1,
			mode: "box",
			unit_of_measurement: "s"
		} }), a = [
			{
				name: "recipients",
				required: !0,
				selector: { select: {
					mode: "dropdown",
					options: [{
						value: "all",
						label: "Tous les téléphones associés"
					}, {
						value: "list",
						label: "Téléphones et utilisateurs choisis"
					}]
				} }
			},
			...e.all === !1 ? [{
				name: "device_ids",
				selector: r(this.deviceOptions)
			}, {
				name: "user_ids",
				selector: r(this.userOptions)
			}] : [],
			{
				name: "timeout",
				required: !0,
				selector: i(5, 600)
			},
			{
				name: "cooldown",
				required: !0,
				selector: i(0, 3600)
			},
			{
				name: "broadcast",
				selector: { boolean: {} }
			},
			{
				name: "escalation",
				selector: { boolean: {} }
			},
			...n ? [
				{
					name: "escalation_device_ids",
					selector: r(this.deviceOptions)
				},
				{
					name: "escalation_user_ids",
					selector: r(this.userOptions)
				},
				{
					name: "escalation_timeout",
					required: !0,
					selector: i(5, 600)
				}
			] : []
		], o = {
			recipients: e.all === void 0 ? void 0 : e.all ? "all" : "list",
			device_ids: e.device_ids,
			user_ids: e.user_ids,
			timeout: t.timeout,
			cooldown: t.cooldown,
			broadcast: t.broadcast ?? !1,
			escalation: !!n,
			escalation_device_ids: n?.targets.device_ids ?? [],
			escalation_user_ids: n?.targets.user_ids ?? [],
			escalation_timeout: n?.timeout
		}, s = Hn(this.definition, this.devices), c = Un(this.definition, this.devices);
		return x`
      ${s && this.deviceOptions.length ? x`<p role="alert">
            ${s}
            ${c === this.definition ? "" : x`<button @click=${() => this.patch(c)}>Retirer les téléphones manquants</button>`}
          </p>` : ""}
      ${this.deviceOptions.length ? "" : x`<p class="hint">Aucun téléphone associé : en associer un dans l'onglet Téléphones.</p>`}
      ${k(this.hass, a, o, Wn, (e) => this._onChange(e), Gn)}
    `;
	}
};
customElements.define("cb-recipients-section", Kn);
// src/editor/sections/summary-section.ts
var qn = (e) => e.kind === "snapshot" ? `photo de ${e.entity_id || "une caméra"}` : e.kind === "template" ? `modèle ${e.template}` : `entités dans l'état ${e.state}`, Jn = class extends Z {
	static {
		this.properties = {
			...Z.properties,
			problems: { attribute: !1 },
			model: { attribute: !1 },
			phone: {},
			_screen: { state: !0 },
			_orientation: { state: !0 },
			_room: { state: !0 }
		};
	}
	constructor() {
		super(), this._resize = new ResizeObserver(([e]) => {
			let { width: t, height: n } = e.contentRect;
			this._room = {
				width: t,
				height: n
			};
		}), this._screen = "ringing", this._orientation = "portrait", this._room = {
			width: 0,
			height: 0
		};
	}
	firstUpdated(e) {
		super.firstUpdated(e), this._resize.observe(this.renderRoot.querySelector(".fit"));
	}
	disconnectedCallback() {
		super.disconnectedCallback(), this._resize.disconnect();
	}
	_goTo(e) {
		this.dispatchEvent(new CustomEvent("cb-go-to", {
			detail: e,
			bubbles: !0,
			composed: !0
		}));
	}
	_recipients() {
		let { all: e, device_ids: t, user_ids: n } = this.definition.targets;
		if (e === void 0) return "non choisi";
		if (e) return "tous les téléphones associés";
		if (!t.length && !n.length) return "personne";
		let r = this.devices.filter((e) => t.includes(e.id)).map((e) => e.name), i = this.users.filter((e) => n.includes(e.id)).map((e) => `tous les téléphones de ${e.name}`);
		return [...r, ...i].join(", ") || "personne";
	}
	_design() {
		let e = this.definition;
		return ["ringing", "active"].map((t) => {
			let n = P(e.screens[t]), r = Ue(n.portrait).length, i = n.portrait.background?.type;
			return `${t === "ringing" ? "Sonnerie" : "Appel en cours"} : ${r} bloc(s)${i ? `, fond ${i}` : ""}, paysage ${n.landscape ? "personnalisé" : "automatique"}`;
		}).join(" · ");
	}
	render() {
		let e = this.definition, t = e.actions.map((e) => `${e.label} (${pn.find(([t]) => t === e.kind)?.[1] ?? e.kind})`), n = [
			[
				"general",
				"Appel",
				[`${e.name} (${e.id}) · priorité ${Tn.find(([t]) => t === e.priority)?.[1] ?? e.priority}${e.enabled ? "" : " · désactivé"}`]
			],
			[
				"activation",
				"Activation",
				[e.options.automation_only ? "Uniquement depuis des automatisations (appel_maison.trigger_call)" : `${e.triggers.length} déclencheur(s), ${e.conditions.length} condition(s), ou depuis des automatisations`]
			],
			[
				"recipients",
				"Destinataires et sonnerie",
				[`${this._recipients()} pendant ${e.ring.timeout} s${e.ring.broadcast ? ", même après une réponse" : ""}`, e.ring.escalation ? `Escalade après ${e.ring.timeout} s, pendant ${e.ring.escalation.timeout} s` : "Pas d'escalade"]
			],
			[
				"design",
				"Écran",
				[this._design()]
			],
			[
				"design",
				"Boutons",
				t.length ? t : ["Aucun"]
			],
			[
				"design",
				"Données lues au début de l'appel",
				e.data_sources.length ? e.data_sources.map(qn) : ["Aucun"]
			]
		], r = Object.entries(this.problems ?? {}).flatMap(([e, t]) => (t ?? []).map((t) => [e, t]));
		return x`
      <div class="summary">
        <div class="data stack">
          ${r.length ? x`<div class="card problems" role="alert">
                <strong>À corriger avant d'enregistrer :</strong>
                <ul>
                  ${r.map(([e, t]) => x`<li><span>${t}</span><button @click=${() => this._goTo(e)}>Corriger</button></li>`)}
                </ul>
              </div>` : C}
          ${n.map(([e, t, r], i) => x`
              <div class="item">
                <div class="spread">
                  <h3>${t}</h3>
                  ${n.findIndex(([t]) => t === e) === i ? x`<button @click=${() => this._goTo(e)}>Modifier</button>` : C}
                </div>
                ${r.map((e) => x`<div class="muted">${e}</div>`)}
              </div>
            `)}
        </div>
        <div class="preview">
          <div class="toolbar">
            <div class="seg" role="group" aria-label="Écran">
              ${["ringing", "active"].map((e) => x`<button aria-pressed=${this._screen === e} @click=${() => this._screen = e}>${e === "ringing" ? "Sonnerie" : "Appel en cours"}</button>`)}
            </div>
            <div class="seg" role="group" aria-label="Orientation">
              ${["portrait", "landscape"].map((e) => x`<button aria-pressed=${this._orientation === e} @click=${() => this._orientation = e}>${e === "portrait" ? "Portrait" : "Paysage"}</button>`)}
            </div>
            <cb-phone-picker .hass=${this.hass} .devices=${this.devices} .value=${this.phone}></cb-phone-picker>
          </div>
          ${this._orientation === "landscape" ? x`<p class="hint">${P(e.screens[this._screen]).landscape ? "Disposition paysage personnalisée." : "Paysage généré depuis la disposition portrait."}</p>` : C}
          <div class="fit">
            ${this.model && this._room.width ? Xt({
			hass: this.hass,
			definition: e,
			model: this.model,
			screen: this._screen,
			orientation: this._orientation,
			room: this._room,
			editable: !1,
			selection: null
		}) : C}
          </div>
        </div>
      </div>
    `;
	}
	static {
		this.styles = [
			X,
			Zt,
			o`
      :host {
        display: block;
        height: 100%;
        min-height: 0;
      }
      .summary {
        display: grid;
        grid-template-columns: minmax(280px, 420px) 1fr;
        gap: 16px;
        height: 100%;
        min-height: 0;
      }
      .data {
        overflow: auto;
        min-height: 0;
      }
      .item {
        border-bottom: 1px solid var(--divider-color);
        padding-bottom: 10px;
        display: flex;
        flex-direction: column;
        gap: 4px;
      }
      .problems {
        border-color: var(--error-color);
      }
      .problems ul {
        margin: 8px 0 0;
        padding: 0;
        list-style: none;
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .problems li {
        display: flex;
        gap: 8px;
        align-items: center;
        justify-content: space-between;
      }
      .preview {
        display: flex;
        flex-direction: column;
        gap: 10px;
        min-height: 0;
      }
      .toolbar {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        align-items: center;
        justify-content: center;
      }
      .seg {
        display: inline-flex;
      }
      .seg button {
        border-radius: 0;
      }
      .seg button:first-child {
        border-radius: 18px 0 0 18px;
      }
      .seg button:last-child {
        border-radius: 0 18px 18px 0;
      }
      .seg button + button {
        border-left-width: 0;
      }
      .seg button[aria-pressed="true"] {
        background: var(--primary-color);
        border-color: var(--primary-color);
        color: var(--text-primary-color, #fff);
      }
      .fit {
        flex: 1;
        min-height: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        overflow: hidden;
      }
      .hint {
        text-align: center;
      }
    `
		];
	}
};
customElements.define("cb-summary-section", Jn);
// src/editor/sections/type-section.ts
var Yn = class extends Z {
	static {
		this.properties = {
			...Z.properties,
			type: {}
		};
	}
	_pick(e) {
		this.dispatchEvent(new CustomEvent("cb-type-picked", {
			detail: e,
			bubbles: !0,
			composed: !0
		}));
	}
	render() {
		return x`
      <div class="stack">
        <p class="hint">Le type fournit un écran de départ ; tout reste modifiable. En changer remplace l'écran.</p>
        <div class="types" role="radiogroup" aria-label="Type d'appel">
          ${Object.keys(q).map((e) => x`
              <button class="type" role="radio" aria-checked=${this.type === e ? "true" : "false"} @click=${() => this._pick(e)}>
                <ha-icon icon=${q[e].icon}></ha-icon>
                <span><b>${q[e].label}</b><small>${q[e].description}</small></span>
              </button>
            `)}
        </div>
      </div>
    `;
	}
	static {
		this.styles = [X, o`
      .types {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
        gap: 8px;
      }
      .type {
        justify-content: flex-start;
        align-items: flex-start;
        text-align: left;
        border-radius: 12px;
        padding: 12px;
      }
      .type ha-icon {
        color: var(--primary-color);
        flex: none;
      }
      .type span {
        display: flex;
        flex-direction: column;
        gap: 2px;
      }
      .type small {
        color: var(--secondary-text-color);
        font-weight: 400;
      }
      .type[aria-checked="true"] {
        border-color: var(--primary-color);
        background: rgba(var(--rgb-primary-color, 3, 169, 244), 0.1);
      }
    `];
	}
};
customElements.define("cb-type-section", Yn);
// src/editor/validation.ts
var Xn = /^[a-z0-9_]+$/, Zn = /^\+?[0-9 ()-]{2,20}$/, Qn = async (e, t) => e.callWS({
	type: "validate_config",
	...t
}), $n = (e, t) => new Promise((n) => {
	let r, i = !1, a = (e) => {
		i || (i = !0, r?.(), n(e));
	};
	e.connection.subscribeMessage((e) => a(e.error), {
		type: "render_template",
		template: t,
		report_errors: !0,
		timeout: 3
	}).then((e) => i ? e() : r = e).catch((e) => a(e.message ?? String(e)));
}), er = (e, t, n) => [
	...e.name.trim() ? [] : ["Saisir un nom."],
	...Xn.test(e.id) ? [] : ["L'identifiant ne peut contenir que des minuscules, des chiffres et _."],
	...n && t.some((t) => t.id === e.id) ? [`L'identifiant « ${e.id} » est déjà utilisé.`] : []
], tr = async (e, t) => {
	if (t.options.automation_only) return [];
	if (!t.triggers.length) return ["Add at least one trigger, or choose \"Lancer cet appel uniquement depuis des automatisations\"."];
	let n = await Qn(e, {
		triggers: t.triggers,
		conditions: t.conditions
	});
	return Object.entries(n).filter(([, e]) => !e.valid).map(([e, t]) => `${e === "triggers" ? "Triggers" : "Conditions"}: ${t.error}`);
}, nr = (e) => {
	let { ring: t, targets: n } = e, r = t.escalation;
	return [
		...n.all === void 0 ? ["Choisir les destinataires : tous les téléphones associés, ou certains téléphones et utilisateurs."] : [],
		...n.all === !1 && !n.device_ids.length && !n.user_ids.length ? ["Choisir les téléphones ou utilisateurs qui reçoivent l'appel."] : [],
		...(t.timeout ?? 0) >= 5 ? [] : ["La sonnerie doit durer au moins 5 secondes."],
		...t.cooldown === void 0 || t.cooldown < 0 ? ["Régler le délai entre deux appels (0 : aucun)."] : [],
		...r && !r.targets.device_ids.length && !r.targets.user_ids.length ? ["Choisir les téléphones ou utilisateurs de l'escalade."] : []
	];
}, rr = (e, t) => {
	let n = z(t, e);
	switch (e.type) {
		case "stream": return e.camera_entity ? null : "choisir la caméra";
		case "snapshot": return n?.kind === "snapshot" && n.entity_id ? null : "choisir la caméra";
		case "image": return e.image_entity || e.url ? null : "choisir une entité image ou saisir une adresse d'image";
		case "text":
		case "tts": return (n?.kind === "template" ? n.template : e.text)?.trim() ? null : "saisir le texte";
		case "entity": return e.entity_id ? null : "choisir l'entité";
		case "entity_list": return (n?.kind === "active_entities" ? n.entity_ids : e.entity_ids)?.length ? null : "choisir les entités";
		case "countdown": return (e.seconds ?? 0) > 0 ? null : "saisir les secondes";
		case "button": {
			let n = B(t, e);
			return n?.label.trim() ? n.kind === "perform" && !n.perform?.perform_action ? "choisir l'action" : n.kind === "script" && !n.script ? "choisir le script" : n.kind === "tel" && !Zn.test(n.target ?? "") ? "saisir un numéro de téléphone valide" : n.kind === "url" && !/^https?:\/\/\S+$/.test(n.target ?? "") ? "saisir une adresse commençant par http:// ou https://" : null : "saisir le libellé";
		}
		default: return null;
	}
}, ir = async (e, t) => {
	let n = [];
	for (let [e, r] of [["ringing", "Sonnerie"], ["active", "Appel en cours"]]) {
		let { pages: i } = t.screens[e];
		for (let a of mt(t.screens[e])) {
			let e = i.findIndex((e) => e.portrait === a || e.landscape === a), o = `${r}${i.length > 1 ? `, page ${e + 1}` : ""}${a === i[e].landscape ? " (landscape)" : ""}`, s = a.background ? rr(a.background, t) : null;
			s && n.push(`${o}, background: ${s}.`);
			for (let e of j) a.zones[e].forEach((r, i) => r.columns.forEach((r) => {
				let a = r && rr(r, t);
				a && n.push(`${o}, ${H[e].toLowerCase()} zone, row ${i + 1}, ${R(r.type).label}: ${a}.`);
			}));
		}
	}
	let r = t.data_sources.filter((e) => e.kind === "template" && e.template.trim());
	(await Promise.all(r.map((t) => t.kind === "template" ? $n(e, t.template) : void 0))).forEach((e, t) => e && n.push(`Template "${r[t].kind === "template" ? r[t].template : ""}": ${e}`)), n.push(...ar(e, t).map((e) => `Le script ${e} n'existe plus.`));
	for (let r of t.actions) {
		let t = r.kind === "perform" ? r.perform?.perform_action : void 0, [i, a] = t?.split(".") ?? [];
		t && !e.services[i]?.[a] && n.push(`L'action ${t} du bouton ${r.label} n'existe pas dans Home Assistant.`);
	}
	return n;
}, ar = (e, t) => t.actions.filter((t) => t.kind === "script" && t.script && !e.states[t.script]).map((e) => e.script), or = async (e, t, n, r, i) => {
	switch (e) {
		case "general": return er(n, r, i);
		case "activation": return tr(t, n);
		case "recipients": return nr(n);
		case "design": return ir(t, n);
		case "type":
		case "summary": return [];
	}
}, sr = [
	["type", "Type"],
	["general", "Appel"],
	["activation", "Activation"],
	["recipients", "Destinataires et sonnerie"],
	["design", "Écran"],
	["summary", "Résumé"]
], cr = class extends E {
	static {
		this.properties = {
			hass: { attribute: !1 },
			definition: { attribute: !1 },
			definitions: { attribute: !1 },
			devices: { attribute: !1 },
			users: { attribute: !1 },
			isNew: { type: Boolean },
			_draft: { state: !0 },
			_step: { state: !0 },
			_reached: { state: !0 },
			_problems: { state: !0 },
			_dirty: { state: !0 },
			_busy: { state: !0 },
			_error: { state: !0 },
			_type: { state: !0 },
			_phone: { state: !0 },
			_model: { state: !0 }
		};
	}
	constructor() {
		super(), this._step = 0, this._reached = 0, this._problems = {}, this._dirty = !1, this._busy = !1;
	}
	willUpdate(e) {
		e.has("definition") && e.get("definition") !== this.definition && (this._draft = this.definition, this._dirty = !1, this._step = 0, this._reached = this.isNew ? 0 : this._steps.length - 1, this._problems = {}, this._type = void 0), !this._phone && this.devices && (this._phone = Dt(this.devices), this._model = Et(this._phone, this.devices, []));
	}
	get _steps() {
		return this.isNew ? sr : sr.slice(1);
	}
	_onType(e) {
		let t = this._draft, n = jn(t, e.detail, this._type);
		t.id !== Mn(t.name) && t.name || (n.id = Nn(Mn(n.name), this.definitions.map((e) => e.id))), this._type = e.detail, this._draft = n, this._dirty = !0, this._problems = {};
	}
	_onPhone(e) {
		this._phone = e.detail.value, this._model = e.detail.model;
	}
	_goToStep(e) {
		let t = this._steps.findIndex(([t]) => t === e.detail);
		t >= 0 && (this._step = t);
	}
	_onChange(e) {
		this._draft = e.detail, this._dirty = !0, this._error = void 0;
		let t = this._steps[this._step][0];
		this._problems[t] && (this._problems = {
			...this._problems,
			[t]: void 0
		});
	}
	async _check(e) {
		let t = this._steps[e][0], n = await or(t, this.hass, this._draft, this.definitions, this.isNew);
		return this._problems = {
			...this._problems,
			[t]: n.length ? n : void 0
		}, n;
	}
	async _run(e) {
		this._busy = !0;
		try {
			await e();
		} catch (e) {
			this._error = e.message ?? String(e);
		} finally {
			this._busy = !1;
		}
	}
	_next() {
		return this._run(async () => {
			this._steps[this._step][0] === "type" && !this._type ? this._problems = {
				...this._problems,
				type: ["Choisir un type."]
			} : (await this._check(this._step)).length || (this._step += 1, this._reached = Math.max(this._reached, this._step), this._steps[this._step][0] === "summary" && await this._checkAll());
		});
	}
	async _checkAll() {
		let e = -1;
		for (let t = 0; t < this._steps.length; t++) (await this._check(t)).length && e < 0 && (e = t);
		return e;
	}
	_goTo(e) {
		e <= this._reached && (this._step = e);
	}
	_save() {
		return this._run(async () => {
			let e = await this._checkAll();
			e >= 0 ? this._step = e : (await O.saveDefinition(this.hass, this._draft), this._close());
		});
	}
	_cancel() {
		(!this._dirty || confirm("Abandonner les modifications ?")) && this._close();
	}
	_close() {
		this.dispatchEvent(new CustomEvent("cb-close", {
			bubbles: !0,
			composed: !0
		}));
	}
	render() {
		let e = this._steps, [t] = e[this._step], n = t === "summary" ? void 0 : this._problems[t], r = this._step === e.length - 1, i = t === "design" || t === "summary";
		return x`
      <div
        class="editor ${i ? "wide" : "narrow"}"
        @cb-definition-changed=${this._onChange}
        @cb-type-picked=${this._onType}
        @cb-phone-change=${this._onPhone}
        @cb-go-to=${this._goToStep}
      >
        <div class="title">
          <ha-icon icon=${this._type ? q[this._type].icon : "mdi:phone-ring"}></ha-icon>
          <h2>${this.isNew ? "Nouvel appel" : this._draft.name}</h2>
        </div>
        <ol class="steps" aria-label="Étapes">
          ${e.map(([e, t], n) => x`
              <li>
                <button
                  class="step ${n < this._step ? "done" : ""} ${this._problems[e] ? "invalid" : ""}"
                  aria-current=${n === this._step ? "step" : "false"}
                  ?disabled=${n > this._reached}
                  @click=${() => this._goTo(n)}
                >
                  <span class="number">${n + 1}</span><span class="label">${t}</span>
                </button>
              </li>
            `)}
        </ol>

        ${this._error ? x`<div class="card error" role="alert">${this._error}</div>` : ""}
        ${n ? x`<div class="card problems" role="alert">
              <strong>À corriger avant de continuer :</strong>
              <ul>
                ${n.map((e) => x`<li>${e}</li>`)}
              </ul>
            </div>` : ""}

        <div class="body">${i ? this._renderStep(t) : x`<div class="card">${this._renderStep(t)}</div>`}</div>

        <div class="footer">
          <div>
            ${this._step > 0 ? x`<button @click=${() => --this._step}><ha-icon icon="mdi:arrow-left"></ha-icon>Retour : ${e[this._step - 1][1]}</button>` : ""}
          </div>
          <div class="center">
            <button @click=${this._cancel}>Annuler</button>
            ${this.isNew ? "" : x`<button class="primary" ?disabled=${this._busy} @click=${this._save}>Enregistrer</button>`}
          </div>
          <div class="end">
            ${r ? this.isNew ? x`<button class="primary" ?disabled=${this._busy} @click=${this._save}>Enregistrer</button>` : "" : x`<button class="primary" ?disabled=${this._busy} @click=${this._next}>
                  Suivant : ${e[this._step + 1][1]}<ha-icon icon="mdi:arrow-right"></ha-icon>
                </button>`}
          </div>
        </div>
      </div>
    `;
	}
	_renderStep(e) {
		let t = this._draft;
		switch (e) {
			case "type": return x`<cb-type-section .hass=${this.hass} .definition=${t} .devices=${this.devices} .users=${this.users} .type=${this._type}></cb-type-section>`;
			case "general": return x`<cb-general-section .hass=${this.hass} .definition=${t} .devices=${this.devices} .users=${this.users} .isNew=${this.isNew}></cb-general-section>`;
			case "activation": return x`<cb-activation-section .hass=${this.hass} .definition=${t} .devices=${this.devices} .users=${this.users}></cb-activation-section>`;
			case "recipients": return x`<cb-recipients-section .hass=${this.hass} .definition=${t} .devices=${this.devices} .users=${this.users}></cb-recipients-section>`;
			case "design": return x`<cb-designer .hass=${this.hass} .definition=${t} .devices=${this.devices} .model=${this._model} .phone=${this._phone}></cb-designer>`;
			case "summary": return x`<cb-summary-section
          .hass=${this.hass}
          .definition=${t}
          .devices=${this.devices}
          .users=${this.users}
          .problems=${this._problems}
          .model=${this._model}
          .phone=${this._phone}
        ></cb-summary-section>`;
		}
	}
	static {
		this.styles = [X, o`
      .editor {
        display: flex;
        flex-direction: column;
        gap: 12px;
      }
      /* The editor fills the window: steps on top, buttons always at the
         bottom, the step in between (forms scroll, designer and summary
         columns scroll on their own). */
      .editor {
        height: calc(100vh - var(--header-height, 56px) - 40px);
        min-height: 480px;
      }
      .body {
        flex: 1;
        min-height: 0;
      }
      .editor.narrow .body {
        overflow: auto;
      }
      /* Form steps: everything in a readable width. */
      .editor.narrow > * {
        width: 100%;
        max-width: 860px;
        margin-inline: auto;
        box-sizing: border-box;
      }
      .editor > * {
        flex-shrink: 0;
      }
      .editor > .body {
        flex-shrink: 1;
      }
      .title {
        display: flex;
        align-items: center;
        gap: 10px;
      }

      .title h2 {
        margin: 0;
      }

      .title ha-icon {
        --mdc-icon-size: 28px;
        color: var(--primary-color);
      }

      /* Steps joined in one bar. */
      .steps {
        display: flex;
        margin: 0;
        padding: 0;
        list-style: none;
        border: 1px solid var(--divider-color);
        border-radius: 22px;
        overflow: hidden;
        background: var(--card-background-color);
      }

      .steps li {
        flex: 1 1 0;
        min-width: 0;
        display: flex;
      }

      .steps li + li {
        border-left: 1px solid var(--divider-color);
      }

      .step {
        flex: 1;
        min-width: 0;
        justify-content: center;
        border: 0;
        border-radius: 0;
        padding: 10px 8px;
        background: none;
      }

      .step .label {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .step .number {
        flex: none;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 20px;
        height: 20px;
        border-radius: 50%;
        background: var(--divider-color);
        font-size: 12px;
      }

      .step.done .number {
        background: rgba(var(--rgb-primary-color, 3, 169, 244), 0.25);
      }

      .step[aria-current="step"] {
        background: var(--primary-color);
        color: var(--text-primary-color, #fff);
      }

      .step[aria-current="step"] .number {
        background: var(--text-primary-color, #fff);
        color: var(--primary-color);
      }

      .step.invalid:not([aria-current="step"]) {
        color: var(--error-color);
      }

      .step.invalid .number {
        background: var(--error-color);
        color: #fff;
      }

      .footer {
        display: grid;
        grid-template-columns: 1fr auto 1fr;
        align-items: center;
        gap: 8px;
      }

      .footer .center {
        display: flex;
        gap: 8px;
      }

      .footer .end {
        display: flex;
        justify-content: flex-end;
      }

      @media (max-width: 700px) {
        .step .label {
          display: none;
        }
        .step[aria-current="step"] .label {
          display: inline;
        }
      }

      .error {
        color: var(--error-color);
      }

      .problems {
        border-color: var(--error-color);
      }

      .problems ul {
        margin: 8px 0 0;
        padding-left: 20px;
      }
    `];
	}
};
customElements.define("cb-call-editor", cr);
// src/ha-fixes.ts
var lr = async () => {
	(await customElements.whenDefined("ha-automation-trigger-editor")).elementStyles.push(o`
      .card-content.card {
        padding: 16px;
      }
    `);
}, ur = () => {
	lr();
}, Q = (e, t, n, r = {}) => x`
  <button class="icon" title=${t} ?disabled=${r.disabled} @click=${n}>
    <ha-icon icon=${e}></ha-icon>
  </button>
`, dr = (e) => {
	e.dispatchEvent(new CustomEvent("cb-changed", {
		bubbles: !0,
		composed: !0
	}));
}, $ = (e) => {
	alert(e.message ?? String(e));
}, fr = class extends E {
	static {
		this.properties = {
			hass: { attribute: !1 },
			definitions: { attribute: !1 },
			devices: { attribute: !1 },
			_testing: { state: !0 },
			_testDevice: { state: !0 }
		};
	}
	_ids() {
		return this.definitions.map((e) => e.id);
	}
	_edit(e, t) {
		this.dispatchEvent(new CustomEvent("cb-edit", {
			detail: {
				definition: e,
				isNew: t
			},
			bubbles: !0,
			composed: !0
		}));
	}
	_create() {
		this._edit(An(Nn("call", this._ids())), !0);
	}
	_duplicate(e) {
		let t = Pn(e);
		t.id = Nn(`${e.id}_copy`, this._ids()), t.name = `${e.name} (copy)`, this._edit(t, !0);
	}
	async _toggle(e) {
		try {
			await O.saveDefinition(this.hass, {
				...e,
				enabled: !e.enabled
			}), dr(this);
		} catch (e) {
			$(e);
		}
	}
	async _delete(e) {
		if (confirm(`Supprimer l'appel « ${e.name} » ?`)) try {
			await O.deleteDefinition(this.hass, e.id), dr(this);
		} catch (e) {
			$(e);
		}
	}
	async _test(e, t) {
		try {
			await O.testCall(this.hass, t, e.id), this._testing = void 0;
		} catch (e) {
			$(e);
		}
	}
	_renderTest(e, t) {
		return x`
      <div class="test">
        ${k(this.hass, [{
			name: "device_id",
			required: !0,
			selector: { select: {
				mode: "dropdown",
				options: t.map((e) => ({
					value: e.id,
					label: e.name
				}))
			} }
		}], { device_id: this._testDevice }, { device_id: "Faire sonner ce téléphone" }, (e) => this._testDevice = e.device_id)}
        <div class="row">
          <button @click=${() => this._testing = void 0}>Annuler</button>
          <button class="primary" ?disabled=${!this._testDevice} @click=${() => this._test(e, this._testDevice)}>
            <ha-icon icon="mdi:phone-ring"></ha-icon>Ring
          </button>
        </div>
      </div>
    `;
	}
	render() {
		let e = (e) => x`<div class="missing" role="alert">
      <ha-icon icon="mdi:alert"></ha-icon>${e}
    </div>`, t = (t) => {
			let n = Hn(t, this.devices);
			return n ? e(n) : C;
		}, n = this.devices.filter((e) => e.has_access);
		return x`
      <div class="stack">
        <div class="spread">
          <h2>Appels</h2>
          <button class="primary" @click=${this._create}>
            <ha-icon icon="mdi:plus"></ha-icon>Nouvel appel
          </button>
        </div>

        ${this.definitions.length === 0 ? x`<div class="card muted">Aucun appel. Créer le premier avec "Nouvel appel".</div>` : this.definitions.map((r) => x`
                <div class="card call ${r.enabled ? "" : "disabled"}">
                  <ha-icon class="type-icon" icon="mdi:phone-ring"></ha-icon>
                  <div class="info">
                    <div class="name">${r.name}</div>
                    <div class="muted">
                      ${r.triggers.length} déclencheur(s) ·
                      <code>${r.id}</code>
                    </div>
                    ${ar(this.hass, r).map((t) => e(`Le script ${t} d'un bouton n'existe plus.`))}
                    ${t(r)}
                  </div>
                  <div class="tools">
                  <span class="badge ${r.priority === "critical" ? "warn" : ""}">
                    ${Tn.find(([e]) => e === r.priority)?.[1] ?? r.priority}
                  </span>
                  ${n.length ? Q("mdi:phone-outgoing", "Appel de test", () => {
			this._testing = this._testing === r.id ? void 0 : r.id, this._testDevice = n[0].id;
		}) : C}
                  ${Q(r.enabled ? "mdi:toggle-switch" : "mdi:toggle-switch-off-outline", r.enabled ? "Désactiver" : "Activer", () => void this._toggle(r))}
                  ${Q("mdi:pencil", "Modifier", () => this._edit(Pn(r), !1))}
                  ${Q("mdi:content-copy", "Dupliquer", () => this._duplicate(r))}
                  ${Q("mdi:delete", "Supprimer", () => void this._delete(r))}
                  </div>
                  ${this._testing === r.id ? this._renderTest(r, n) : C}
                </div>
              `)}
      </div>
    `;
	}
	static {
		this.styles = [X, o`
      .missing {
        display: flex;
        align-items: center;
        gap: 4px;
        color: var(--error-color, #db4437);
        font-size: 12px;
        --mdc-icon-size: 16px;
      }
      .types {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
        gap: 8px;
      }

      .type {
        justify-content: flex-start;
        border-radius: 8px;
        padding: 10px 12px;
      }

      .call {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 12px;
      }

      .tools {
        display: flex;
        align-items: center;
        gap: 4px;
        margin-left: auto;
      }

      .call.disabled {
        opacity: 0.6;
      }

      .type-icon {
        --mdc-icon-size: 28px;
        color: var(--primary-color);
      }

      .info {
        flex: 1 1 200px;
        min-width: 0;
      }

      .name {
        font-weight: 500;
      }

      .test {
        flex-basis: 100%;
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
    `];
	}
};
customElements.define("cb-calls-view", fr);
// src/views/pairing-card.ts
var pr = class extends E {
	static {
		this.properties = {
			hass: { attribute: !1 },
			users: { attribute: !1 },
			_open: { state: !0 },
			_userId: { state: !0 },
			_internal: { state: !0 },
			_copied: { state: !0 },
			_pairing: { state: !0 },
			_error: { state: !0 },
			_busy: { state: !0 },
			_now: { state: !0 }
		};
	}
	constructor() {
		super(), this._open = !1, this._internal = !1, this._copied = !1, this._busy = !1, this._now = Date.now();
	}
	disconnectedCallback() {
		super.disconnectedCallback(), clearInterval(this._timer);
	}
	_start() {
		this._open = !0, this._userId = void 0, this._pairing = void 0, this._error = void 0;
	}
	_close() {
		this._open = !1, this._pairing = void 0, clearInterval(this._timer);
	}
	async _create() {
		if (this._userId) {
			this._busy = !0, this._error = void 0, this._copied = !1;
			try {
				this._pairing = await O.createPairing(this.hass, this._userId, this._internal), this._now = Date.now(), clearInterval(this._timer), this._timer = setInterval(() => this._now = Date.now(), 1e3);
			} catch (e) {
				this._error = e.message ?? String(e);
			} finally {
				this._busy = !1;
			}
		}
	}
	async _copy(e) {
		await navigator.clipboard.writeText(e), this._copied = !0;
	}
	_renderQr(e) {
		let t = Math.max(0, Math.round(e.expires_at - this._now / 1e3));
		return t ? x`
      <div class="qr">${A(this.hass, { qr_code: {
			data: e.link,
			scale: 6,
			error_correction_level: "medium"
		} }, void 0, () => void 0)}</div>
      <p class="muted">
        Ouvrir Appel Maison sur le téléphone et choisir « Scanner le QR code ». Le code sert une seule fois, encore
        ${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}. Adresse de Home Assistant :
        ${e.url}
      </p>
      <p class="muted">Sur le téléphone à associer, ouvrir plutôt le lien.</p>
      <div class="row">
        <a class="link-button" href=${e.link}><ha-icon icon="mdi:open-in-app"></ha-icon>Ouvrir dans l'app</a>
        <button @click=${() => this._copy(e.link)}>
          <ha-icon icon="mdi:content-copy"></ha-icon>${this._copied ? "Copié" : "Copier le lien"}
        </button>
      </div>
      <div class="row"><button @click=${this._create}>Nouveau code</button><button @click=${this._close}>Terminé</button></div>
    ` : x`<p class="muted" role="status">Le code a expiré.</p>
        <div class="row"><button class="primary" @click=${this._create}>Nouveau code</button></div>`;
	}
	render() {
		if (!this._open) return x`<div class="row"><button class="primary" @click=${this._start}><ha-icon icon="mdi:qrcode"></ha-icon>Associer un téléphone</button></div>`;
		let e = this.users.map((e) => ({
			value: e.id,
			label: e.name
		}));
		return x`
      <div class="card stack">
        <h3>Associer un téléphone</h3>
        ${this._pairing ? this._renderQr(this._pairing) : x`
              ${k(this.hass, [{
			name: "user_id",
			required: !0,
			selector: { select: {
				mode: "dropdown",
				options: e
			} }
		}, {
			name: "internal",
			selector: { boolean: {} }
		}], {
			user_id: this._userId,
			internal: this._internal
		}, {
			user_id: "Le téléphone agit en tant que",
			internal: "Utiliser l'adresse locale"
		}, (e) => {
			this._userId = e.user_id, this._internal = e.internal ?? !1;
		}, {
			user_id: "Les boutons des appels s'exécutent avec les droits de cet utilisateur.",
			internal: "Pour un téléphone qui n'atteint Home Assistant qu'à la maison ou par VPN."
		})}
              ${this._error ? x`<div class="error" role="alert">${this._error}</div>` : C}
              <div class="row">
                <button @click=${this._close}>Annuler</button>
                <button class="primary" ?disabled=${!this._userId || this._busy} @click=${this._create}>Afficher le QR code</button>
              </div>
            `}
      </div>
    `;
	}
	static {
		this.styles = [X, o`
      h3 {
        margin: 0;
        font-weight: 500;
      }
      .qr {
        display: flex;
        justify-content: center;
        padding: 8px;
        background: #fff;
        border-radius: 12px;
        align-self: center;
      }
      .error {
        color: var(--error-color);
      }
      .link-button {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 7px 14px;
        border: 1px solid var(--primary-color);
        border-radius: 18px;
        background: var(--primary-color);
        color: var(--text-primary-color, #fff);
        text-decoration: none;
        font: inherit;
        font-size: 13px;
        font-weight: 500;
      }
    `];
	}
};
customElements.define("cb-pairing-card", pr);
// src/views/devices-view.ts
var mr = class extends E {
	static {
		this.properties = {
			hass: { attribute: !1 },
			devices: { attribute: !1 },
			users: { attribute: !1 },
			definitions: { attribute: !1 },
			_renaming: { state: !0 },
			_name: { state: !0 },
			_notify: { state: !0 },
			_choices: { state: !0 }
		};
	}
	connectedCallback() {
		super.connectedCallback(), this._poll = setInterval(() => {
			this._renaming || dr(this);
		}, 5e3);
	}
	disconnectedCallback() {
		super.disconnectedCallback(), clearInterval(this._poll);
	}
	async _run(e) {
		try {
			await e(), dr(this);
		} catch (e) {
			$(e);
		}
	}
	_saveName(e) {
		let t = this._name?.trim();
		this._renaming = void 0, t && this._run(() => O.updateDevice(this.hass, e.id, t, this._notify ?? "auto"));
	}
	_renderRename(e) {
		return x`
      <div class="rename">
        ${k(this.hass, [{
			name: "name",
			required: !0,
			selector: { text: {} }
		}, {
			name: "notify",
			required: !0,
			selector: { select: {
				mode: "dropdown",
				options: [
					{
						value: "auto",
						label: "Automatique (selon le modèle)"
					},
					{
						value: "none",
						label: "Aucun"
					},
					...[.../* @__PURE__ */ new Set([...this._choices ?? [], ...e.notify_service.startsWith("notify.") ? [e.notify_service] : []])].map((e) => ({
						value: e,
						label: e
					}))
				]
			} }
		}], {
			name: this._name,
			notify: this._notify
		}, {
			name: "Nom du téléphone",
			notify: "Canal de secours (app officielle Home Assistant)"
		}, (e) => {
			this._name = e.name, this._notify = e.notify;
		}, { notify: "Réveille ce téléphone quand la connexion directe est coupée. Choisir ce même téléphone." })}
        <div class="row">
          <button @click=${() => this._renaming = void 0}>Annuler</button>
          <button class="primary" ?disabled=${!this._name?.trim()} @click=${() => this._saveName(e)}>Enregistrer</button>
        </div>
      </div>
    `;
	}
	_revoke(e) {
		confirm(`Révoquer « ${e.name} » ? Il ne recevra plus d'appels.`) && this._run(() => O.revokeDevice(this.hass, e.id));
	}
	_delete(e) {
		confirm(`Supprimer « ${e.name} » ? Il faudra l'associer à nouveau.`) && this._run(() => O.deleteDevice(this.hass, e.id));
	}
	_userName(e) {
		return this.users.find((t) => t.id === e)?.name ?? e;
	}
	render() {
		return x`
      <div class="stack">
        <h2>Téléphones</h2>
        <p class="hint">
          Installer l'app Appel Maison sur le téléphone, puis l'associer avec le QR code ci-dessous.
        </p>
        <cb-pairing-card .hass=${this.hass} .users=${this.users}></cb-pairing-card>
        ${this.devices.length === 0 ? x`<div class="card muted">Aucun téléphone associé.</div>` : this.devices.map((e) => x`
                <div class="card device ${e.revoked ? "revoked" : ""}">
                  <ha-icon icon=${e.platform === "ios" ? "mdi:apple-ios" : "mdi:android"}></ha-icon>
                  <div class="info">
                    <div class="name">
                      ${e.name}
                      ${e.revoked ? x`<span class="badge warn">révoqué</span>` : C}
                      ${!e.revoked && !e.has_access ? x`<span
                            class="badge warn"
                            title="Son jeton ou son utilisateur a été supprimé dans Home Assistant : ce téléphone ne sonne pas. Le supprimer puis l'associer à nouveau."
                            >accès supprimé</span
                          >` : C}
                      ${e.has_access ? x`<span class="badge ${e.connected || e.economy && e.backup ? "on" : "warn"}">${e.connected ? "connecté" : e.economy ? "économie" : "déconnecté"}</span>
                            <span class="badge ${e.backup ? "on" : ""}" title=${e.backup ? `notify.${e.backup}` : "Pas de canal de secours : Modifier pour le choisir"}
                              >${e.backup ? "secours prêt" : "sans secours"}</span
                            >` : C}
                    </div>
                    <div class="muted">
                      ${this._userName(e.user_id)} · app ${e.app_version} · vu
                      ${Fn(e.last_seen)}
                    </div>
                  </div>
                  <div class="tools">
                  ${Q("mdi:pencil", "Modifier", () => {
			this._renaming = e.id, this._name = e.name, this._notify = e.notify_service, O.notifyChoices(this.hass).then((e) => this._choices = e, $);
		})}
                  ${e.revoked ? C : Q("mdi:cancel", "Révoquer", () => this._revoke(e))}
                  ${Q("mdi:delete", "Supprimer", () => this._delete(e))}
                  </div>
                  ${this._renaming === e.id ? this._renderRename(e) : C}
                </div>
              `)}
      </div>
    `;
	}
	static {
		this.styles = [X, o`
      .device {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 12px;
      }

      .tools {
        display: flex;
        gap: 4px;
        margin-left: auto;
      }

      .rename {
        flex-basis: 100%;
        display: flex;
        flex-direction: column;
        gap: 8px;
      }

      .device.revoked {
        opacity: 0.6;
      }

      .info {
        flex: 1 1 200px;
        min-width: 0;
      }

      .name {
        display: flex;
        align-items: center;
        gap: 8px;
        font-weight: 500;
      }
    `];
	}
};
customElements.define("cb-devices-view", mr);
// src/timing.ts
var hr = [
	[
		"ha_ms",
		"Home Assistant",
		"#5c6bc0"
	],
	[
		"send_ms",
		"Envoi",
		"#26a69a"
	],
	[
		"delivery_ms",
		"Acheminement",
		"#ffa726"
	],
	[
		"phone_ms",
		"Téléphone",
		"#ab47bc"
	],
	[
		"open_ms",
		"Écran d'appel",
		"#78909c"
	],
	[
		"load_ms",
		"Appel chargé",
		"#8d6e63"
	]
], gr = (e) => hr.flatMap(([t, n, r]) => {
	let i = e[t];
	return typeof i == "number" ? [{
		key: t,
		label: n,
		ms: Math.max(i, 0),
		color: r
	}] : [];
}), _r = (e) => e === null ? "—" : e < 1e3 ? `${e} ms` : `${(e / 1e3).toFixed(e < 1e4 ? 2 : 1)} s`, vr = (e, t) => {
	let n = [];
	return e.push_result && e.push_result !== "ok" && n.push("téléphone injoignable"), t ? (t.idle && n.push("téléphone en veille profonde"), t.power_save && n.push("économie d'énergie active"), t.battery_optimized && n.push("optimisation de batterie active"), t.interactive === !1 && n.push("écran éteint"), t.full_screen_intent === !1 && n.push("autorisation plein écran manquante"), t.waiting && n.push("un autre appel était affiché"), t.standby_bucket && n.push(`standby bucket ${t.standby_bucket}`), t.network && n.push(`réseau ${t.network}`)) : e.push_result === "ok" && n.push("pas encore de mesure du téléphone"), e.sync_error_ms !== null && n.push(`précision ±${_r(e.sync_error_ms)}`), n;
}, yr = (e, t) => {
	let n = Object.keys(e.summary);
	return n.length === 0 ? x`<div class="muted">Aucun téléphone joignable.</div>` : x`
    <div class="timing">
      ${n.map((n) => {
		let r = e.summary[n], i = gr(r), a = i.reduce((e, t) => e + t.ms, 0);
		return x`
          <div class="phone">
            <div class="spread">
              <span>${t(n)}</span>
              <span class="muted">sonne après <strong>${_r(r.total_ms)}</strong></span>
            </div>
            ${a > 0 ? x`<div class="bar" role="img" aria-label=${i.map((e) => `${e.label} ${_r(e.ms)}`).join(", ")}>
                  ${i.map((e) => x`<span
                        style="flex-grow: ${e.ms}; background: ${e.color}"
                        title="${e.label}: ${_r(e.ms)}"
                      ></span>`)}
                </div>` : C}
            <div class="legend">
              ${i.map((e) => x`<span><i style="background: ${e.color}"></i>${e.label} ${_r(e.ms)}</span>`)}
            </div>
            <div class="hint">${vr(r, e.devices[n]?.phone?.device).join(" · ")}</div>
          </div>
        `;
	})}
    </div>
  `;
}, br = o`
  .timing {
    display: flex;
    flex-direction: column;
    gap: 12px;
    padding: 4px 0 4px 36px;
  }

  .phone {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .bar {
    display: flex;
    height: 10px;
    border-radius: 5px;
    overflow: hidden;
    background: var(--divider-color);
  }

  .bar span {
    min-width: 2px;
  }

  .legend {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 14px;
    font-size: 12px;
  }

  .legend i {
    display: inline-block;
    width: 8px;
    height: 8px;
    border-radius: 2px;
    margin-right: 5px;
  }
`, xr = {
	ringing: "sonne",
	answered: "répondu",
	ended: "terminé, répondu",
	declined: "refusé",
	missed: "manqué",
	cancelled: "annulé"
}, Sr = {
	ringing: "mdi:phone-ring",
	answered: "mdi:phone-in-talk",
	ended: "mdi:phone-hangup",
	declined: "mdi:phone-remove",
	missed: "mdi:phone-missed",
	cancelled: "mdi:phone-cancel"
}, Cr = class extends E {
	static {
		this.properties = {
			hass: { attribute: !1 },
			devices: { attribute: !1 },
			_calls: { state: !0 },
			_settings: { state: !0 }
		};
	}
	constructor() {
		super(), this._calls = [];
	}
	connectedCallback() {
		super.connectedCallback(), this._load();
	}
	async _load() {
		try {
			let [e, t] = await Promise.all([O.history(this.hass), O.getSettings(this.hass)]);
			this._calls = e, this._settings = t.history;
		} catch (e) {
			$(e);
		}
	}
	_deviceName(e) {
		return e && this.devices.find((t) => t.id === e)?.name || "—";
	}
	_hint(e) {
		return x`${e.enabled ? e.limit === "days" ? `Appels des ${e.max_days} derniers jours.` : `Les ${e.max_calls} derniers appels.` : "Appels depuis le dernier redémarrage de Home Assistant (historique désactivé dans Réglages)."} Les appels figurent aussi dans le <a href="/logbook">Journal de Home Assistant</a>.`;
	}
	render() {
		return x`
      <div class="stack">
        <div class="spread">
          <h2>Historique</h2>
          ${Q("mdi:refresh", "Actualiser", () => void this._load())}
        </div>
        ${this._settings ? x`<p class="hint">${this._hint(this._settings)}</p>` : C}
        ${this._calls.length === 0 ? x`<div class="card muted">Aucun appel.</div>` : x`
              <div class="card list">
                ${this._calls.map((e) => x`
                    <div class="entry">
                      <div class="head">
                        <ha-icon icon=${Sr[e.state] ?? "mdi:phone"}></ha-icon>
                        <div class="info">
                          <div>${e.definition_name}</div>
                          <div class="muted">
                            ${Fn(e.started_at)} · ${xr[e.state] ?? e.state}${e.answered_by ? ` par ${e.answered_by_name ?? this._deviceName(e.answered_by)}` : ""}
                          </div>
                        </div>
                      </div>
                      ${e.timing ? yr(e.timing, (e) => this._deviceName(e)) : C}
                    </div>
                  `)}
              </div>
            `}
      </div>
    `;
	}
	static {
		this.styles = [
			X,
			br,
			o`
      .list {
        padding: 0;
      }

      .entry {
        display: flex;
        flex-direction: column;
        gap: 8px;
        padding: 12px 16px;
        border-bottom: 1px solid var(--divider-color);
      }

      .head {
        display: flex;
        align-items: center;
        gap: 12px;
      }

      .entry:last-child {
        border-bottom: none;
      }
    `
		];
	}
};
customElements.define("cb-history-view", Cr);
// src/views/settings-view.ts
var wr = {
	enabled: "Conserver l'historique des appels",
	limit: "Limite",
	max_calls: "Appels à conserver",
	max_days: "Jours à conserver"
}, Tr = { enabled: "Chaque appel est enregistré et reste visible après un redémarrage. Désactiver supprime les appels enregistrés." }, Er = [["calls", "Nombre d'appels"], ["days", "Âge en jours"]], Dr = class extends E {
	static {
		this.properties = {
			hass: { attribute: !1 },
			_settings: { state: !0 },
			_saved: { state: !0 },
			_saving: { state: !0 }
		};
	}
	connectedCallback() {
		super.connectedCallback(), this._load();
	}
	async _load() {
		try {
			this._settings = await O.getSettings(this.hass), this._saved = JSON.stringify(this._settings);
		} catch (e) {
			$(e);
		}
	}
	async _save() {
		this._saving = !0;
		try {
			this._settings = await O.saveSettings(this.hass, this._settings), this._saved = JSON.stringify(this._settings);
		} catch (e) {
			$(e);
		} finally {
			this._saving = !1;
		}
	}
	_onHistory(e) {
		let t = this._settings.history, n = (e, t) => typeof e == "number" && e >= 1 ? e : t;
		this._settings = {
			...this._settings,
			history: {
				enabled: !!e.enabled,
				limit: e.limit === "days" ? "days" : "calls",
				max_calls: n(e.max_calls, t.max_calls),
				max_days: n(e.max_days, t.max_days)
			}
		};
	}
	render() {
		let e = this._settings;
		return e ? x`
      <div class="stack">
        <h2>Réglages</h2>
        <p class="hint">Valables pour tous les téléphones.</p>

        <div class="card stack">
          <h3>Diagnostic</h3>
          ${k(this.hass, [{
			name: "trace_latency",
			selector: { boolean: {} }
		}], e.diagnostics, { trace_latency: "Mesurer la latence des appels" }, (t) => this._settings = {
			...e,
			diagnostics: { trace_latency: !!t.trace_latency }
		}, { trace_latency: "Chaque appel enregistre la durée de chaque étape, du déclencheur à la sonnerie : visible dans l'Historique, le fichier de diagnostic et l'événement appel_maison_call_timing." })}
        </div>

        <div class="card stack">
          <h3>Historique</h3>
          <p class="hint">
            Les appels figurent toujours dans le journal de Home Assistant, selon la durée de conservation de l'enregistreur.
          </p>
          ${k(this.hass, [{
			name: "enabled",
			selector: { boolean: {} }
		}, ...e.history.enabled ? [{
			name: "limit",
			required: !0,
			selector: { select: {
				mode: "dropdown",
				options: ze(Er)
			} }
		}, e.history.limit === "days" ? {
			name: "max_days",
			required: !0,
			selector: { number: {
				min: 1,
				max: 3650,
				mode: "box",
				unit_of_measurement: "days"
			} }
		} : {
			name: "max_calls",
			required: !0,
			selector: { number: {
				min: 1,
				max: 1e4,
				mode: "box"
			} }
		}] : []], e.history, wr, (e) => this._onHistory(e), Tr)}
        </div>

        <div class="row end">
          <button
            class="primary"
            ?disabled=${this._saving || JSON.stringify(e) === this._saved}
            @click=${() => void this._save()}
          >
            Enregistrer
          </button>
        </div>
      </div>
    ` : C;
	}
	static {
		this.styles = [X, o`
      .end {
        justify-content: flex-end;
      }
    `];
	}
};
// src/appel-maison-panel.ts
customElements.define("cb-settings-view", Dr), ur();
var Or = [
	[
		"calls",
		"Appels",
		"mdi:phone-ring"
	],
	[
		"devices",
		"Téléphones",
		"mdi:cellphone"
	],
	[
		"history",
		"Historique",
		"mdi:history"
	],
	[
		"settings",
		"Réglages",
		"mdi:cog"
	]
], kr = class extends E {
	static {
		this.properties = {
			hass: { attribute: !1 },
			narrow: { type: Boolean },
			panel: { attribute: !1 },
			_tab: { state: !0 },
			_editing: { state: !0 },
			_isNew: { state: !0 },
			_definitions: { state: !0 },
			_devices: { state: !0 },
			_users: { state: !0 },
			_error: { state: !0 }
		};
	}
	constructor() {
		super(), this._loaded = !1, this._tab = "calls", this._isNew = !1, this._definitions = [], this._devices = [], this._users = [];
	}
	updated() {
		this.hass && !this._loaded && (this._loaded = !0, this.hass.loadFragmentTranslation("config"), this._load());
	}
	async _load() {
		try {
			[this._definitions, this._devices, this._users] = await Promise.all([
				O.listDefinitions(this.hass),
				O.listDevices(this.hass),
				O.listUsers(this.hass)
			]), this._error = void 0;
		} catch (e) {
			this._error = e.message ?? String(e);
		}
	}
	_edit(e) {
		this._editing = e.detail.definition, this._isNew = e.detail.isNew;
	}
	_closeEditor() {
		this._editing = void 0, this._load();
	}
	render() {
		return x`
      <div class="toolbar">
        <ha-menu-button .hass=${this.hass} .narrow=${this.narrow}></ha-menu-button>
        <div class="title">
          Appel Maison${this.panel?.config.version ? x`<span class="version">v${this.panel.config.version}</span>` : C}
        </div>
      </div>
      ${this._editing ? C : x`
            <nav class="tabs">
              ${Or.map(([e, t, n]) => x`
                  <button
                    class="tab ${this._tab === e ? "selected" : ""}"
                    @click=${() => this._tab = e}
                  >
                    <ha-icon icon=${n}></ha-icon>${t}
                  </button>
                `)}
            </nav>
          `}
      <main class=${this._editing ? "editing" : ""} @cb-changed=${() => this._load()}>
        ${this._error ? x`<div class="card error">${this._error}</div>` : C}
        ${this._renderContent()}
      </main>
    `;
	}
	_renderContent() {
		if (this._editing) return x`<cb-call-editor
        .hass=${this.hass}
        .definition=${this._editing}
        .isNew=${this._isNew}
        .definitions=${this._definitions}
        .devices=${this._devices}
        .users=${this._users}
        @cb-close=${this._closeEditor}
      ></cb-call-editor>`;
		switch (this._tab) {
			case "calls": return x`<cb-calls-view
          .hass=${this.hass}
          .definitions=${this._definitions}
          .devices=${this._devices}
          @cb-edit=${this._edit}
        ></cb-calls-view>`;
			case "devices": return x`<cb-devices-view
          .hass=${this.hass}
          .devices=${this._devices}
          .users=${this._users}
          .definitions=${this._definitions}
        ></cb-devices-view>`;
			case "history": return x`<cb-history-view .hass=${this.hass} .devices=${this._devices}></cb-history-view>`;
			case "settings": return x`<cb-settings-view .hass=${this.hass}></cb-settings-view>`;
		}
	}
	static {
		this.styles = [X, o`
      :host {
        display: block;
        min-height: 100vh;
        background: var(--primary-background-color);
      }

      .toolbar {
        display: flex;
        align-items: center;
        gap: 8px;
        height: var(--header-height, 56px);
        padding: 0 12px;
        background: var(--app-header-background-color, var(--primary-color));
        color: var(--app-header-text-color, var(--text-primary-color, #fff));
      }

      .title {
        display: flex;
        align-items: baseline;
        gap: 8px;
        font-size: 20px;
      }

      .version {
        font-size: 12px;
        opacity: 0.7;
      }

      .tabs {
        display: flex;
        gap: 4px;
        padding: 0 16px;
        border-bottom: 1px solid var(--divider-color);
        background: var(--app-header-background-color, var(--primary-color));
      }

      .tab {
        border: none;
        border-radius: 0;
        border-bottom: 2px solid transparent;
        padding: 12px 16px;
        color: var(--app-header-text-color, var(--text-primary-color, #fff));
        opacity: 0.8;
      }

      .tab:hover {
        background: transparent;
        opacity: 1;
      }

      .tab.selected {
        border-bottom-color: var(--app-header-text-color, #fff);
        opacity: 1;
      }

      main {
        max-width: 1000px;
        margin: 0 auto;
        padding: 16px;
      }

      /* The designer uses the whole width. */
      main.editing {
        max-width: 1800px;
      }

      .error {
        margin-bottom: 16px;
        color: var(--error-color);
      }
    `];
	}
};
customElements.define("appel-maison-panel", kr);
export { kr as AppelMaisonPanel };
