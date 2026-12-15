window.__ModuleLoader__.load({
	id: "@deepseek-ai/dsh-client-locale",
	factory: (require) => {
		var module = { exports: {} };
		var exports = module.exports;
		Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
		let react = require("react");
		let _deepseek_ai_dsh_client_ui_primitives = require("@deepseek-ai/dsh-client-ui-primitives");
		let react_jsx_runtime = require("react/jsx-runtime");
		let _deepseek_ai_dsh_client_store = require("@deepseek-ai/dsh-client-store");
		//#region src/client/bootstrap.ts
		/**
		* Validate initialization data returned over the preload IPC bridge.
		* @param value - untrusted IPC response.
		* @returns language initialization with no persistence side effects.
		*/
		function parseLocaleBootstrap(value) {
			if (typeof value !== "object" || value === null || !("languages" in value) || !Array.isArray(value.languages) || !value.languages.every((language) => typeof language === "string") || !("preference" in value) || value.preference !== null && typeof value.preference !== "string") throw new TypeError("locale: invalid native initialization data");
			return {
				languages: value.languages,
				preference: value.preference
			};
		}
		//#endregion
		//#region ../../../vendor/cosmokit/lib/index.js
		/** Return true when a value is `null` or `undefined`. */
		function isNullable(value) {
			return value === null || value === void 0;
		}
		/** Return true for non-array object values. */
		function isPlainObject(data) {
			return data && typeof data === "object" && !Array.isArray(data);
		}
		/** Filter object entries and return a new object. */
		function filterKeys(object, filter) {
			return Object.fromEntries(Object.entries(object).filter(([key, value]) => filter(key, value)));
		}
		/** Map object values while preserving the original key set. */
		function mapValues(object, transform) {
			return Object.fromEntries(Object.entries(object).map(([key, value]) => [key, transform(value, key)]));
		}
		/** Pick selected keys from an object, optionally including `undefined` values. */
		function pick(source, keys, forced) {
			if (!keys) return { ...source };
			const result = {};
			for (const key of keys) if (forced || source[key] !== void 0) result[key] = source[key];
			return result;
		}
		/** Shared config references used by schema validators and plugin runtimes. */
		const write = Symbol.for("cosmokit.volatile.write");
		function snapshot(value, ancestors = /* @__PURE__ */ new Set()) {
			if (typeof value === "function") throw new TypeError("volatile config cannot contain functions");
			if (value === null || typeof value !== "object") return value;
			if (ancestors.has(value)) throw new TypeError("volatile config cannot contain cycles");
			ancestors.add(value);
			try {
				if (Array.isArray(value)) return Object.freeze(value.map((item) => snapshot(item, ancestors)));
				if (Object.getPrototypeOf(value) !== Object.prototype && Object.getPrototypeOf(value) !== null) throw new TypeError("volatile config objects must be plain objects or arrays");
				return Object.freeze(Object.fromEntries(Object.entries(value).map(([key, item]) => [key, snapshot(item, ancestors)])));
			} finally {
				ancestors.delete(value);
			}
		}
		/**
		* Create a detached reference containing an immutable copy of the supplied data.
		* @param value - validated config data; class instances and functions are unsupported.
		* @returns a reference whose value is updated only by its owning runtime.
		*/
		function createVolatile(value) {
			let current = snapshot(value);
			return Object.freeze({
				get: () => current,
				[write]: (value) => {
					current = value;
				}
			});
		}
		/**
		* Identify references across ESM/CJS copies of the shared library.
		* @param value - a parsed config value.
		* @returns whether the value implements the shared reference protocol.
		*/
		function isVolatile(value) {
			return typeof value === "object" && value !== null && write in value;
		}
		/** Test values using `instanceof` with a `toStringTag` fallback. */
		function is(type, value) {
			if (arguments.length === 1) return (value) => is(type, value);
			return type in globalThis && value instanceof globalThis[type] || Object.prototype.toString.call(value).slice(8, -1) === type;
		}
		function isArrayBufferLike(value) {
			return is("ArrayBuffer", value) || is("SharedArrayBuffer", value);
		}
		function isArrayBufferSource(value) {
			return isArrayBufferLike(value) || ArrayBuffer.isView(value);
		}
		/** Binary source detection and base64/hex conversion helpers. */
		var Binary;
		(function(Binary) {
			Binary.is = isArrayBufferLike;
			Binary.isSource = isArrayBufferSource;
			function fromSource(source) {
				if (ArrayBuffer.isView(source)) return source.buffer.slice(source.byteOffset, source.byteOffset + source.byteLength);
				else return source;
			}
			Binary.fromSource = fromSource;
			function toBase64(source) {
				source = fromSource(source);
				if (typeof Buffer !== "undefined") return Buffer.from(source).toString("base64");
				let binary = "";
				const bytes = new Uint8Array(source);
				for (let i = 0; i < bytes.byteLength; i++) binary += String.fromCharCode(bytes[i]);
				return btoa(binary);
			}
			Binary.toBase64 = toBase64;
			function fromBase64(source) {
				if (typeof Buffer !== "undefined") return fromSource(Buffer.from(source, "base64"));
				return Uint8Array.from(atob(source), (c) => c.charCodeAt(0));
			}
			Binary.fromBase64 = fromBase64;
			function toHex(source) {
				source = fromSource(source);
				if (typeof Buffer !== "undefined") return Buffer.from(source).toString("hex");
				return Array.from(new Uint8Array(source), (byte) => byte.toString(16).padStart(2, "0")).join("");
			}
			Binary.toHex = toHex;
			function fromHex(source) {
				if (typeof Buffer !== "undefined") return fromSource(Buffer.from(source, "hex"));
				const hex = source.length % 2 === 0 ? source : source.slice(0, source.length - 1);
				const buffer = [];
				for (let i = 0; i < hex.length; i += 2) buffer.push(parseInt(`${hex[i]}${hex[i + 1]}`, 16));
				return Uint8Array.from(buffer).buffer;
			}
			Binary.fromHex = fromHex;
		})(Binary || (Binary = {}));
		Binary.fromBase64;
		Binary.toBase64;
		Binary.fromHex;
		Binary.toHex;
		/** Deep-clone common JavaScript values while preserving prototypes and cycles. */
		function clone(source, refs = /* @__PURE__ */ new Map()) {
			if (!source || typeof source !== "object") return source;
			if (is("Date", source)) return new Date(source.valueOf());
			if (is("RegExp", source)) return new RegExp(source.source, source.flags);
			if (isArrayBufferLike(source)) return source.slice(0);
			if (ArrayBuffer.isView(source)) return source.buffer.slice(source.byteOffset, source.byteOffset + source.byteLength);
			const cached = refs.get(source);
			if (cached) return cached;
			if (Array.isArray(source)) {
				const result = [];
				refs.set(source, result);
				source.forEach((value, index) => {
					result[index] = Reflect.apply(clone, null, [value, refs]);
				});
				return result;
			}
			const result = Object.create(Object.getPrototypeOf(source));
			refs.set(source, result);
			for (const key of Reflect.ownKeys(source)) {
				const descriptor = { ...Reflect.getOwnPropertyDescriptor(source, key) };
				if ("value" in descriptor) descriptor.value = Reflect.apply(clone, null, [descriptor.value, refs]);
				Reflect.defineProperty(result, key, descriptor);
			}
			return result;
		}
		/**
		* Compare values recursively, treating two volatile references as equal regardless of value.
		* Strict comparison distinguishes null/undefined, treats opaque objects by identity,
		* compares URLs by normalized href, treats array holes as undefined, and considers distinct cyclic structures unequal.
		* @param a - first value.
		* @param b - second value.
		* @param strict - whether to require strict data equality outside volatile references.
		* @returns whether the values compare equal.
		*/
		function deepEqual(a, b, strict) {
			const ancestors = /* @__PURE__ */ new Set();
			function compare(a, b) {
				if (a === b) return true;
				if (isVolatile(a) || isVolatile(b)) return isVolatile(a) && isVolatile(b);
				if (!strict && isNullable(a) && isNullable(b)) return true;
				if (typeof a !== typeof b || typeof a !== "object" || !a || !b) return false;
				if (ancestors.has(a)) return false;
				function check(test, then) {
					return test(a) ? test(b) ? then(a, b) : false : test(b) ? false : void 0;
				}
				ancestors.add(a);
				try {
					return check(Array.isArray, (a, b) => {
						if (a.length !== b.length) return false;
						for (let index = 0; index < a.length; index++) if (!compare(a[index], b[index])) return false;
						return true;
					}) ?? check(is("Date"), (a, b) => a.valueOf() === b.valueOf()) ?? check(is("URL"), (a, b) => a.href === b.href) ?? check(is("RegExp"), (a, b) => a.source === b.source && a.flags === b.flags) ?? check(isArrayBufferLike, (a, b) => {
						if (a.byteLength !== b.byteLength) return false;
						const viewA = new Uint8Array(a);
						const viewB = new Uint8Array(b);
						for (let i = 0; i < viewA.length; i++) if (viewA[i] !== viewB[i]) return false;
						return true;
					}) ?? ((!strict || [a, b].every((value) => Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null)) && Object.keys({
						...a,
						...b
					}).every((key) => compare(a[key], b[key])));
				} finally {
					ancestors.delete(a);
				}
			}
			return compare(a, b);
		}
		/** Time constants plus parsing and formatting helpers. */
		var Time;
		(function(Time) {
			Time.millisecond = 1;
			Time.second = 1e3;
			Time.minute = Time.second * 60;
			Time.hour = Time.minute * 60;
			Time.day = Time.hour * 24;
			Time.week = Time.day * 7;
			let timezoneOffset = (/* @__PURE__ */ new Date()).getTimezoneOffset();
			function setTimezoneOffset(offset) {
				timezoneOffset = offset;
			}
			Time.setTimezoneOffset = setTimezoneOffset;
			function getTimezoneOffset() {
				return timezoneOffset;
			}
			Time.getTimezoneOffset = getTimezoneOffset;
			function getDateNumber(date = /* @__PURE__ */ new Date(), offset) {
				if (typeof date === "number") date = new Date(date);
				if (offset === void 0) offset = timezoneOffset;
				return Math.floor((date.valueOf() / Time.minute - offset) / 1440);
			}
			Time.getDateNumber = getDateNumber;
			function fromDateNumber(value, offset) {
				const date = new Date(value * Time.day);
				if (offset === void 0) offset = timezoneOffset;
				return new Date(+date + offset * Time.minute);
			}
			Time.fromDateNumber = fromDateNumber;
			const numeric = /\d+(?:\.\d+)?/.source;
			const timeRegExp = new RegExp(`^${[
				"w(?:eek(?:s)?)?",
				"d(?:ay(?:s)?)?",
				"h(?:our(?:s)?)?",
				"m(?:in(?:ute)?(?:s)?)?",
				"s(?:ec(?:ond)?(?:s)?)?"
			].map((unit) => `(${numeric}${unit})?`).join("")}$`);
			function parseTime(source) {
				const capture = timeRegExp.exec(source);
				if (!capture) return 0;
				return (parseFloat(capture[1]) * Time.week || 0) + (parseFloat(capture[2]) * Time.day || 0) + (parseFloat(capture[3]) * Time.hour || 0) + (parseFloat(capture[4]) * Time.minute || 0) + (parseFloat(capture[5]) * Time.second || 0);
			}
			Time.parseTime = parseTime;
			function parseDate(date) {
				const parsed = parseTime(date);
				if (parsed) date = Date.now() + parsed;
				else if (/^\d{1,2}(:\d{1,2}){1,2}$/.test(date)) date = `${(/* @__PURE__ */ new Date()).toLocaleDateString()}-${date}`;
				else if (/^\d{1,2}-\d{1,2}-\d{1,2}(:\d{1,2}){1,2}$/.test(date)) date = `${(/* @__PURE__ */ new Date()).getFullYear()}-${date}`;
				return date ? new Date(date) : /* @__PURE__ */ new Date();
			}
			Time.parseDate = parseDate;
			function format(ms) {
				const abs = Math.abs(ms);
				if (abs >= Time.day - Time.hour / 2) return Math.round(ms / Time.day) + "d";
				else if (abs >= Time.hour - Time.minute / 2) return Math.round(ms / Time.hour) + "h";
				else if (abs >= Time.minute - Time.second / 2) return Math.round(ms / Time.minute) + "m";
				else if (abs >= Time.second) return Math.round(ms / Time.second) + "s";
				return ms + "ms";
			}
			Time.format = format;
			function toDigits(source, length = 2) {
				return source.toString().padStart(length, "0");
			}
			Time.toDigits = toDigits;
			function template(template, time = /* @__PURE__ */ new Date()) {
				return template.replace("yyyy", time.getFullYear().toString()).replace("yy", time.getFullYear().toString().slice(2)).replace("MM", toDigits(time.getMonth() + 1)).replace("dd", toDigits(time.getDate())).replace("hh", toDigits(time.getHours())).replace("mm", toDigits(time.getMinutes())).replace("ss", toDigits(time.getSeconds())).replace("SSS", toDigits(time.getMilliseconds(), 3));
			}
			Time.template = template;
		})(Time || (Time = {}));
		//#endregion
		//#region ../../../vendor/schemastery/src/index.ts
		const kSchema = Symbol.for("schemastery");
		const kValidationError = Symbol.for("ValidationError");
		globalThis.__schemastery_index__ ??= 0;
		globalThis.__schemastery_refs__ = void 0;
		var ValidationError = class extends TypeError {
			constructor(message, options) {
				let prefix = "$";
				for (const segment of options.path || []) if (typeof segment === "string") prefix += "." + segment;
				else if (typeof segment === "number") prefix += "[" + segment + "]";
				else if (typeof segment === "symbol") prefix += `[Symbol(${segment.toString()})]`;
				if (prefix.startsWith(".")) prefix = prefix.slice(1);
				super((prefix === "$" ? "" : `${prefix} `) + message);
				this.options = options;
				this.name = "ValidationError";
			}
			static is(error) {
				return !!error?.[kValidationError];
			}
		};
		Object.defineProperty(ValidationError.prototype, kValidationError, { value: true });
		const Schema = function(options) {
			const schema = function(data, options = {}) {
				return Schema.resolve(data, schema, options)[0];
			};
			if (options.refs) {
				const refs = mapValues(options.refs, (options) => new Schema(options));
				const getRef = (uid) => refs[uid];
				for (const key in refs) {
					const options = refs[key];
					options.sKey = getRef(options.sKey);
					options.inner = getRef(options.inner);
					options.list = options.list && options.list.map(getRef);
					options.dict = options.dict && mapValues(options.dict, getRef);
				}
				return refs[options.uid];
			}
			Object.assign(schema, options);
			if (typeof schema.callback === "string") try {
				schema.callback = new Function("return " + schema.callback)();
			} catch {}
			Object.defineProperty(schema, "uid", { value: globalThis.__schemastery_index__++ });
			Object.setPrototypeOf(schema, Schema.prototype);
			schema.meta ||= {};
			schema.toString = schema.toString.bind(schema);
			return schema;
		};
		Schema.prototype = Object.create(Function.prototype);
		Schema.prototype[kSchema] = true;
		Object.defineProperty(Schema.prototype, "~standard", { get() {
			return {
				version: 1,
				vendor: "schemastery",
				validate: (value) => {
					try {
						return { value: Schema.resolve(value, this, {})[0] };
					} catch (error) {
						if (ValidationError.is(error)) return { issues: [{
							message: error.message,
							path: error.options.path
						}] };
						throw error;
					}
				}
			};
		} });
		Schema.ValidationError = ValidationError;
		Schema.prototype.toJSON = function toJSON() {
			if (globalThis.__schemastery_refs__) {
				globalThis.__schemastery_refs__[this.uid] ??= JSON.parse(JSON.stringify({ ...this }));
				return this.uid;
			}
			globalThis.__schemastery_refs__ = { [this.uid]: { ...this } };
			globalThis.__schemastery_refs__[this.uid] = JSON.parse(JSON.stringify({ ...this }));
			const result = {
				uid: this.uid,
				refs: globalThis.__schemastery_refs__
			};
			globalThis.__schemastery_refs__ = void 0;
			return result;
		};
		Schema.prototype.set = function set(key, value) {
			this.dict[key] = value;
			return this;
		};
		Schema.prototype.push = function push(value) {
			this.list.push(value);
			return this;
		};
		function mergeDesc(original, messages) {
			const result = typeof original === "string" ? { "": original } : { ...original };
			for (const locale in messages) {
				const value = messages[locale];
				if (value?.$description || value?.$desc) result[locale] = value.$description || value.$desc;
				else if (typeof value === "string") result[locale] = value;
			}
			return result;
		}
		function getInner(value) {
			return value?.$value ?? value?.$inner;
		}
		function extractKeys(data) {
			return filterKeys(data ?? {}, (key) => !key.startsWith("$"));
		}
		Schema.prototype.i18n = function i18n(messages) {
			const schema = Schema(this);
			const desc = mergeDesc(schema.meta.description, messages);
			if (Object.keys(desc).length) schema.meta.description = desc;
			if (schema.dict) schema.dict = mapValues(schema.dict, (inner, key) => {
				return inner.i18n(mapValues(messages, (data) => getInner(data)?.[key] ?? data?.[key]));
			});
			if (schema.list) schema.list = schema.list.map((inner, index) => {
				return inner.i18n(mapValues(messages, (data = {}) => {
					if (Array.isArray(getInner(data))) return getInner(data)[index];
					if (Array.isArray(data)) return data[index];
					return extractKeys(data);
				}));
			});
			if (schema.inner) schema.inner = schema.inner.i18n(mapValues(messages, (data) => {
				if (getInner(data)) return getInner(data);
				return extractKeys(data);
			}));
			if (schema.sKey) schema.sKey = schema.sKey.i18n(mapValues(messages, (data) => data?.$key));
			return schema;
		};
		Schema.prototype.extra = function extra(key, value) {
			const schema = Schema(this);
			schema.meta = {
				...schema.meta,
				[key]: value
			};
			return schema;
		};
		for (const key of [
			"required",
			"disabled",
			"collapse",
			"hidden",
			"loose"
		]) Object.assign(Schema.prototype, { [key](value = true) {
			const schema = Schema(this);
			schema.meta = {
				...schema.meta,
				[key]: value
			};
			return schema;
		} });
		Schema.prototype.deprecated = function deprecated() {
			const schema = Schema(this);
			schema.meta.badges ||= [];
			schema.meta.badges.push({
				text: "deprecated",
				type: "danger"
			});
			return schema;
		};
		Schema.prototype.experimental = function experimental() {
			const schema = Schema(this);
			schema.meta.badges ||= [];
			schema.meta.badges.push({
				text: "experimental",
				type: "warning"
			});
			return schema;
		};
		Schema.prototype.pattern = function pattern(regexp) {
			const schema = Schema(this);
			const pattern = pick(regexp, ["source", "flags"]);
			schema.meta = {
				...schema.meta,
				pattern
			};
			return schema;
		};
		Schema.prototype.simplify = function simplify(value) {
			if (isVolatile(value)) value = value.get();
			if (deepEqual(value, this.meta.default, this.type === "dict")) return null;
			if (isNullable(value)) return value;
			if (this.type === "object" || this.type === "dict") {
				const result = {};
				for (const key in value) {
					const item = (this.type === "object" ? this.dict[key] : this.inner)?.simplify(value[key]);
					if (this.type === "dict" || !isNullable(item)) result[key] = item;
				}
				if (deepEqual(result, this.meta.default, this.type === "dict")) return null;
				return result;
			} else if (this.type === "array" || this.type === "tuple") {
				const result = [];
				value.forEach((value, index) => {
					const schema = this.type === "array" ? this.inner : this.list[index];
					const item = schema ? schema.simplify(value) : value;
					result.push(item);
				});
				return result;
			} else if (this.type === "intersect") {
				const result = {};
				for (const item of this.list) Object.assign(result, item.simplify(value));
				return result;
			} else if (this.type === "union") for (const schema of this.list) try {
				Schema.resolve(value, schema, {});
				return schema.simplify(value);
			} catch {}
			return value;
		};
		Schema.prototype.toString = function toString(inline) {
			return formatters[this.type]?.(this, inline) ?? `Schema<${this.type}>`;
		};
		Schema.prototype.role = function role(role, extra) {
			const schema = Schema(this);
			schema.meta = {
				...schema.meta,
				role,
				extra
			};
			return schema;
		};
		for (const key of [
			"default",
			"link",
			"comment",
			"description",
			"max",
			"min",
			"step"
		]) Object.assign(Schema.prototype, { [key](value) {
			const schema = Schema(this);
			schema.meta = {
				...schema.meta,
				[key]: value
			};
			return schema;
		} });
		Schema.prototype.volatile = function volatile() {
			if (this.meta.volatile) throw new TypeError("volatile schema is already wrapped");
			return this.extra("volatile", true);
		};
		const resolvers = {};
		const checkedVolatile = Symbol("checked-volatile-schema");
		function validateVolatileSchema(schema, path = [], blocked = false, seen = /* @__PURE__ */ new Map()) {
			const states = seen.get(schema) ?? /* @__PURE__ */ new Set();
			if (states.has(blocked)) return;
			states.add(blocked);
			seen.set(schema, states);
			if (schema.meta?.volatile && blocked) throw new ValidationError("volatile fields require a fixed object path without an enclosing volatile field", { path });
			const nested = blocked || !!schema.meta?.volatile;
			if (schema.dict) for (const [key, child] of Object.entries(schema.dict)) validateVolatileSchema(child, [...path, key], nested, seen);
			if (schema.sKey) validateVolatileSchema(schema.sKey, [...path, "<key>"], true, seen);
			if (schema.inner && (schema.type !== "lazy" || schema.inner[kSchema])) validateVolatileSchema(schema.inner, [...path, "*"], true, seen);
			if (schema.list) for (let index = 0; index < schema.list.length; index++) validateVolatileSchema(schema.list[index], [...path, String(index)], true, seen);
		}
		Schema.extend = function extend(type, resolve) {
			resolvers[type] = resolve;
		};
		Schema.resolve = function resolve(data, schema, options = {}, strict = false) {
			if (!schema) return [data];
			if (!options[checkedVolatile]) {
				validateVolatileSchema(schema, options.path);
				options = {
					...options,
					[checkedVolatile]: true
				};
			}
			if (schema.meta?.volatile) {
				const inner = Schema(schema);
				inner.meta = {
					...schema.meta,
					volatile: false
				};
				const [value, adapted] = Schema.resolve(data, inner, options, strict);
				try {
					return [createVolatile(value), adapted];
				} catch (error) {
					throw new ValidationError(error instanceof Error ? error.message : String(error), options);
				}
			}
			if (options.ignore?.(data, schema)) return [data];
			if (isNullable(data) && schema.type !== "lazy") {
				if (schema.meta.required) throw new ValidationError(`missing required value`, options);
				let current = schema;
				let fallback = schema.meta.default;
				while (current?.type === "intersect" && isNullable(fallback)) {
					current = current.list[0];
					fallback = current?.meta.default;
				}
				if (isNullable(fallback)) return [data];
				data = clone(fallback);
			}
			const callback = resolvers[schema.type];
			if (!callback) throw new ValidationError(`unsupported type "${schema.type}"`, options);
			try {
				return callback(data, schema, options, strict);
			} catch (error) {
				if (!schema.meta.loose) throw error;
				return [schema.meta.default];
			}
		};
		Schema.from = function from(source) {
			if (isNullable(source)) return Schema.any();
			else if ([
				"string",
				"number",
				"boolean"
			].includes(typeof source)) return Schema.const(source).required();
			else if (source[kSchema]) return source;
			else if (typeof source === "function") switch (source) {
				case String: return Schema.string().required();
				case Number: return Schema.number().required();
				case Boolean: return Schema.boolean().required();
				case Function: return Schema.function().required();
				default: return Schema.is(source).required();
			}
			else throw new TypeError(`cannot infer schema from ${source}`);
		};
		Schema.lazy = function lazy(builder) {
			const toJSON = () => {
				if (!schema.inner[kSchema]) {
					schema.inner = schema.builder();
					schema.inner.meta = {
						...schema.meta,
						...schema.inner.meta
					};
				}
				return schema.inner.toJSON();
			};
			const schema = new Schema({
				type: "lazy",
				builder,
				inner: { toJSON }
			});
			return schema;
		};
		Schema.natural = function natural() {
			return Schema.number().step(1).min(0);
		};
		Schema.percent = function percent() {
			return Schema.number().step(.01).min(0).max(1).role("slider");
		};
		Schema.date = function date() {
			return Schema.union([Schema.is(Date), Schema.transform(Schema.string().role("datetime"), (value, options) => {
				const date = new Date(value);
				if (isNaN(+date)) throw new ValidationError(`invalid date "${value}"`, options);
				return date;
			}, true)]);
		};
		Schema.regExp = function regExp(flag = "") {
			return Schema.union([Schema.is(RegExp), Schema.transform(Schema.string().role("regexp", { flag }), (value, options) => {
				try {
					return new RegExp(value, flag);
				} catch (e) {
					throw new ValidationError(e.message, options);
				}
			}, true)]);
		};
		Schema.arrayBuffer = function arrayBuffer(encoding) {
			return Schema.union([
				Schema.is(ArrayBuffer),
				Schema.is(SharedArrayBuffer),
				Schema.transform(Schema.any(), (value, options) => {
					if (Binary.isSource(value)) return Binary.fromSource(value);
					throw new ValidationError(`expected ArrayBufferSource but got ${value}`, options);
				}, true),
				...encoding ? [Schema.transform(Schema.string(), (value, options) => {
					try {
						return encoding === "base64" ? Binary.fromBase64(value) : Binary.fromHex(value);
					} catch (e) {
						throw new ValidationError(e.message, options);
					}
				}, true)] : []
			]);
		};
		Schema.extend("lazy", (data, schema, options, strict) => {
			if (!schema.inner[kSchema]) {
				schema.inner = schema.builder();
				schema.inner.meta = {
					...schema.meta,
					...schema.inner.meta
				};
				validateVolatileSchema(schema.inner, options.path, true);
			}
			return Schema.resolve(data, schema.inner, options, strict);
		});
		Schema.extend("any", (data) => {
			return [data];
		});
		Schema.extend("never", (data, _, options) => {
			throw new ValidationError(`expected nullable but got ${data}`, options);
		});
		Schema.extend("const", (data, { value }, options) => {
			if (deepEqual(data, value)) return [value];
			throw new ValidationError(`expected ${value} but got ${data}`, options);
		});
		function checkWithinRange(data, meta, description, options, skipMin = false) {
			const { max = Infinity, min = -Infinity } = meta;
			if (data > max) throw new ValidationError(`expected ${description} <= ${max} but got ${data}`, options);
			if (data < min && !skipMin) throw new ValidationError(`expected ${description} >= ${min} but got ${data}`, options);
		}
		Schema.extend("string", (data, { meta }, options) => {
			if (typeof data !== "string") throw new ValidationError(`expected string but got ${data}`, options);
			if (meta.pattern) {
				const regexp = new RegExp(meta.pattern.source, meta.pattern.flags);
				if (!regexp.test(data)) throw new ValidationError(`expect string to match regexp ${regexp}`, options);
			}
			checkWithinRange(data.length, meta, "string length", options);
			return [data];
		});
		function decimalShift(data, digits) {
			const str = data.toString();
			if (str.includes("e")) return data * Math.pow(10, digits);
			const index = str.indexOf(".");
			if (index === -1) return data * Math.pow(10, digits);
			const frac = str.slice(index + 1);
			const integer = str.slice(0, index);
			if (frac.length <= digits) return +(integer + frac.padEnd(digits, "0"));
			return +(integer + frac.slice(0, digits) + "." + frac.slice(digits));
		}
		function isMultipleOf(data, min, step) {
			step = Math.abs(step);
			if (!/^\d+\.\d+$/.test(step.toString())) return (data - min) % step === 0;
			const index = step.toString().indexOf(".");
			const digits = step.toString().slice(index + 1).length;
			return Math.abs(decimalShift(data, digits) - decimalShift(min, digits)) % decimalShift(step, digits) === 0;
		}
		Schema.extend("number", (data, { meta }, options) => {
			if (typeof data !== "number") throw new ValidationError(`expected number but got ${data}`, options);
			checkWithinRange(data, meta, "number", options);
			const { step } = meta;
			if (step && !isMultipleOf(data, meta.min ?? 0, step)) throw new ValidationError(`expected number multiple of ${step} but got ${data}`, options);
			return [data];
		});
		Schema.extend("boolean", (data, _, options) => {
			if (typeof data === "boolean") return [data];
			throw new ValidationError(`expected boolean but got ${data}`, options);
		});
		Schema.extend("bitset", (data, { bits, meta }, options) => {
			let value = 0, keys = [];
			if (typeof data === "number") {
				value = data;
				for (const key in bits) if (data & bits[key]) keys.push(key);
			} else if (Array.isArray(data)) {
				keys = data;
				for (const key of keys) {
					if (typeof key !== "string") throw new ValidationError(`expected string but got ${key}`, options);
					if (key in bits) value |= bits[key];
				}
			} else throw new ValidationError(`expected number or array but got ${data}`, options);
			if (value === meta.default) return [value];
			return [value, keys];
		});
		Schema.extend("function", (data, _, options) => {
			if (typeof data === "function") return [data];
			throw new ValidationError(`expected function but got ${data}`, options);
		});
		Schema.extend("is", (data, { constructor }, options) => {
			if (typeof constructor === "function") {
				if (data instanceof constructor) return [data];
				throw new ValidationError(`expected ${constructor.name} but got ${data}`, options);
			} else {
				if (isNullable(data)) throw new ValidationError(`expected ${constructor} but got ${data}`, options);
				let prototype = Object.getPrototypeOf(data);
				while (prototype) {
					if (prototype.constructor?.name === constructor) return [data];
					prototype = Object.getPrototypeOf(prototype);
				}
				throw new ValidationError(`expected ${constructor} but got ${data}`, options);
			}
		});
		function property(data, key, schema, options) {
			try {
				const [value, adapted] = Schema.resolve(data[key], schema, {
					...options,
					path: [...options.path || [], key]
				});
				if (adapted !== void 0) data[key] = adapted;
				return value;
			} catch (e) {
				if (!options?.autofix) throw e;
				delete data[key];
				return schema.meta.volatile ? createVolatile(schema.meta.default) : schema.meta.default;
			}
		}
		Schema.extend("array", (data, { inner, meta }, options) => {
			if (!Array.isArray(data)) throw new ValidationError(`expected array but got ${data}`, options);
			checkWithinRange(data.length, meta, "array length", options, !isNullable(inner.meta.default));
			return [data.map((_, index) => property(data, index, inner, options))];
		});
		Schema.extend("dict", (data, { inner, sKey }, options, strict) => {
			if (!isPlainObject(data)) throw new ValidationError(`expected object but got ${data}`, options);
			const result = {};
			for (const key in data) {
				let rKey;
				try {
					rKey = Schema.resolve(key, sKey, options)[0];
				} catch (error) {
					if (strict) continue;
					throw error;
				}
				result[rKey] = property(data, key, inner, options);
				data[rKey] = data[key];
				if (key !== rKey) delete data[key];
			}
			return [result];
		});
		Schema.extend("tuple", (data, { list }, options, strict) => {
			if (!Array.isArray(data)) throw new ValidationError(`expected array but got ${data}`, options);
			const result = list.map((inner, index) => property(data, index, inner, options));
			if (strict) return [result];
			result.push(...data.slice(list.length));
			return [result];
		});
		function merge(result, data) {
			for (const key in data) {
				if (key in result) continue;
				result[key] = data[key];
			}
		}
		Schema.extend("object", (data, { dict }, options, strict) => {
			if (!isPlainObject(data)) throw new ValidationError(`expected object but got ${data}`, options);
			const result = {};
			for (const key in dict) {
				const value = property(data, key, dict[key], options);
				if (!isNullable(value) || key in data) result[key] = value;
			}
			if (!strict) merge(result, data);
			return [result];
		});
		Schema.extend("union", (data, { list, toString }, options, strict) => {
			const messages = [];
			for (const inner of list) try {
				return Schema.resolve(data, inner, options, strict);
			} catch (error) {
				messages.push(error);
			}
			throw new ValidationError(`expected ${toString()} but got ${JSON.stringify(data)}`, options);
		});
		Schema.extend("intersect", (data, { list, toString }, options, strict) => {
			if (!list.length) return [data];
			let result;
			for (const inner of list) {
				const value = Schema.resolve(data, inner, options, true)[0];
				if (isNullable(value)) continue;
				if (isNullable(result)) result = value;
				else if (typeof result !== typeof value) throw new ValidationError(`expected ${toString()} but got ${JSON.stringify(data)}`, options);
				else if (typeof value === "object") merge(result ??= {}, value);
				else if (result !== value) throw new ValidationError(`expected ${toString()} but got ${JSON.stringify(data)}`, options);
			}
			if (!strict && isPlainObject(data)) merge(result, data);
			return [result];
		});
		Schema.extend("transform", (data, { inner, callback, preserve }, options) => {
			const [result, adapted = data] = Schema.resolve(data, inner, options, true);
			if (preserve) return [callback(result)];
			else return [callback(result), callback(adapted)];
		});
		const formatters = {};
		function defineMethod(name, keys, format) {
			formatters[name] = format;
			Object.assign(Schema, { [name](...args) {
				const schema = new Schema({ type: name });
				keys.forEach((key, index) => {
					switch (key) {
						case "sKey":
							schema.sKey = args[index] ?? Schema.string();
							break;
						case "inner":
							schema.inner = Schema.from(args[index]);
							break;
						case "list":
							schema.list = args[index].map(Schema.from);
							break;
						case "dict":
							schema.dict = mapValues(args[index], Schema.from);
							break;
						case "bits":
							schema.bits = {};
							for (const key in args[index]) {
								if (typeof args[index][key] !== "number") continue;
								schema.bits[key] = args[index][key];
							}
							break;
						case "callback": {
							const callback = schema.callback = args[index];
							callback["toJSON"] ||= () => callback.toString();
							break;
						}
						case "constructor": {
							const constructor = schema.constructor = args[index];
							if (typeof constructor === "function") constructor["toJSON"] ||= () => constructor["name"];
							break;
						}
						default: schema[key] = args[index];
					}
				});
				if (name === "object" || name === "dict") schema.meta.default = {};
				else if (name === "array" || name === "tuple") schema.meta.default = [];
				else if (name === "bitset") schema.meta.default = 0;
				return schema;
			} });
		}
		defineMethod("is", ["constructor"], ({ constructor }) => {
			if (typeof constructor === "function") return constructor.name;
			else return constructor;
		});
		defineMethod("any", [], () => "any");
		defineMethod("never", [], () => "never");
		defineMethod("const", ["value"], ({ value }) => typeof value === "string" ? JSON.stringify(value) : value);
		defineMethod("string", [], () => "string");
		defineMethod("number", [], () => "number");
		defineMethod("boolean", [], () => "boolean");
		defineMethod("bitset", ["bits"], () => "bitset");
		defineMethod("function", [], () => "function");
		defineMethod("array", ["inner"], ({ inner }) => `${inner.toString(true)}[]`);
		defineMethod("dict", ["inner", "sKey"], ({ inner, sKey }) => `{ [key: ${sKey.toString()}]: ${inner.toString()} }`);
		defineMethod("tuple", ["list"], ({ list }) => `[${list.map((inner) => inner.toString()).join(", ")}]`);
		defineMethod("object", ["dict"], ({ dict }) => {
			if (Object.keys(dict).length === 0) return "{}";
			return `{ ${Object.entries(dict).map(([key, inner]) => {
				return `${key}${inner.meta.required ? "" : "?"}: ${inner.toString()}`;
			}).join(", ")} }`;
		});
		defineMethod("union", ["list"], ({ list }, inline) => {
			const result = list.map(({ toString: format }) => format()).join(" | ");
			return inline ? `(${result})` : result;
		});
		defineMethod("intersect", ["list"], ({ list }) => {
			return `${list.map((inner) => inner.toString(true)).join(" & ")}`;
		});
		defineMethod("transform", [
			"inner",
			"callback",
			"preserve"
		], ({ inner }, isInner) => inner.toString(isInner));
		//#endregion
		//#region src/locale-settings.ts
		/** Locale preference stored in the Host user-settings document. */
		/** Settings namespace owned by the locale plugin. */
		const LOCALE_SETTINGS_NAMESPACE = "locale";
		/** Field carrying an explicit locale selection; absence delegates to the browser. */
		const LOCALE_PREFERENCE_FIELD = "preference";
		/** Accepted BCP 47-style language ids. */
		const LOCALE_ID_PATTERN = /^[A-Za-z]{2,8}(?:-[A-Za-z0-9]{1,8})*$/u;
		/** Locale identifiers shipped by the browser client. */
		const LOCALE_IDS = [
			"zh",
			"en",
			"ar"
		];
		/** Durable locale schema; also the wire envelope the browser scope validates against. */
		const LocaleSettingsFields = { [LOCALE_PREFERENCE_FIELD]: Schema.string().pattern(LOCALE_ID_PATTERN).required(false) };
		Schema.object(LocaleSettingsFields);
		//#endregion
		//#region src/locales/zh.ts
		/** zh base dictionary for the common namespace: cross-feature standard words. */
		const zh$1 = {
			"ok": "确定",
			"cancel": "取消",
			"close": "关闭",
			"copy": "复制",
			"copied": "复制成功",
			"codeBlock.title": "代码块",
			"codeBlock.wrap": "自动换行",
			"codeBlock.unwrap": "取消自动换行",
			"copy.failed": "复制失败",
			"copy.value": "复制值",
			"copy.json": "复制 JSON",
			"copy.path": "复制属性路径",
			"copy.prettyJson": "复制格式化 JSON",
			"copy.compactJson": "复制紧凑 JSON",
			"copy.optionsHint": "{action}；右键点击可选择复制方式",
			"retry": "重试",
			"loading": "加载中…",
			"load.failed": "加载失败",
			"submit": "提交",
			"submitting": "正在提交…",
			"next": "下一步",
			"previous": "上一步",
			"skip": "跳过",
			"delete": "删除",
			"edit": "编辑",
			"save": "保存",
			"search": "搜索",
			"more": "更多",
			"collapse": "收起",
			"expand": "展开",
			"back": "返回",
			"brand.localBuild": "DSH 本地构建",
			"workspace.defaultName": "默认工作区",
			"unknown": "未知",
			"none": "无",
			"truncated": "已截断",
			"json.label": "JSON",
			"markdown.footnotes": "脚注",
			"markdown.truncatedCharacters": "… 已截断，共 {total} 字符",
			"number.thousand": "{value}K",
			"number.million": "{value}M"
		};
		//#endregion
		//#region src/locales/en.ts
		/** en base dictionary for the common namespace, checked complete against the zh key set. */
		const en$1 = {
			"ok": "OK",
			"cancel": "Cancel",
			"close": "Close",
			"copy": "Copy",
			"copied": "Copied",
			"codeBlock.title": "Code block",
			"codeBlock.wrap": "Wrap lines",
			"codeBlock.unwrap": "Do not wrap lines",
			"copy.failed": "Copy failed",
			"copy.value": "Copy value",
			"copy.json": "Copy JSON",
			"copy.path": "Copy property path",
			"copy.prettyJson": "Copy pretty JSON",
			"copy.compactJson": "Copy compact JSON",
			"copy.optionsHint": "{action}; right-click for copy options",
			"retry": "Retry",
			"loading": "Loading…",
			"load.failed": "Failed to load",
			"submit": "Submit",
			"submitting": "Submitting…",
			"next": "Next",
			"previous": "Previous",
			"skip": "Skip",
			"delete": "Delete",
			"edit": "Edit",
			"save": "Save",
			"search": "Search",
			"more": "More",
			"collapse": "Collapse",
			"expand": "Expand",
			"back": "Back",
			"brand.localBuild": "DSH Local Build",
			"workspace.defaultName": "Default workspace",
			"unknown": "Unknown",
			"none": "None",
			"truncated": "Truncated",
			"json.label": "JSON",
			"markdown.footnotes": "Footnotes",
			"markdown.truncatedCharacters": "… truncated at {total} characters",
			"number.thousand": "{value}K",
			"number.million": "{value}M"
		};
		//#endregion
		//#region src/locales/ar.ts
		/** ar base dictionary for the common namespace, checked complete against the zh key set. */
		const ar$1 = {
			"ok": "موافق",
			"cancel": "إلغاء",
			"close": "إغلاق",
			"copy": "نسخ",
			"copied": "تم النسخ",
			"codeBlock.title": "كتلة الكود",
			"codeBlock.wrap": "التفاف الأسطر",
			"codeBlock.unwrap": "إلغاء الالتفاف",
			"copy.failed": "فشل النسخ",
			"copy.value": "نسخ القيمة",
			"copy.json": "نسخ JSON",
			"copy.path": "نسخ مسار الخاصية",
			"copy.prettyJson": "نسخ JSON منسّق",
			"copy.compactJson": "نسخ JSON مضغوط",
			"copy.optionsHint": "{action}؛ انقر بالزر الأيمن لاختيار طريقة النسخ",
			"retry": "إعادة المحاولة",
			"loading": "جارٍ التحميل…",
			"load.failed": "فشل التحميل",
			"submit": "إرسال",
			"submitting": "جارٍ الإرسال…",
			"next": "التالي",
			"previous": "السابق",
			"skip": "تخطٍّ",
			"delete": "حذف",
			"edit": "تحرير",
			"save": "حفظ",
			"search": "بحث",
			"more": "المزيد",
			"collapse": "طيّ",
			"expand": "توسيع",
			"back": "رجوع",
			"brand.localBuild": "بناء DSH المحلي",
			"workspace.defaultName": "مساحة العمل الافتراضية",
			"unknown": "غير معروف",
			"none": "بلا",
			"truncated": "مقتطع",
			"json.label": "JSON",
			"markdown.footnotes": "الحواشي",
			"markdown.truncatedCharacters": "… مقتطع، الإجمالي {total} حرفًا",
			"number.thousand": "{value}K",
			"number.million": "{value}M"
		};
		//#endregion
		//#region src/locales/settings.ts
		/** `settings.locale` namespace dictionaries (the Language row's copy). */
		/** Simplified Chinese dictionary (the key-set source of truth). */
		const zh = { "language.title": "语言" };
		/** English dictionary, checked complete against the zh key set. */
		const en = { "language.title": "Language" };
		/** Arabic dictionary, checked complete against the zh key set. */
		const ar = { "language.title": "اللغة" };
		//#endregion
		//#region \0dsh-css:C:\Users\DELL\Desktop\DeepSeek Harness 3D v2\packages\client\locale\src\client\LanguageRow.module.css.mjs
		const css = ".-eIXQa_row{border-bottom:.5px solid var(--dsw-alias-border-l2);align-items:center;gap:8px;padding:16px 0;display:flex}.-eIXQa_rowText{flex-direction:column;flex:1;gap:4px;min-width:0;padding-right:48px;display:flex}.-eIXQa_title{color:var(--dsw-alias-label-primary);font-size:14px;font-weight:400;line-height:22px}.-eIXQa_selector{border-radius:var(--dsw-radius-md);background:var(--dsw-alias-bg-module-platform);height:36px;font:inherit;color:var(--dsw-alias-label-primary);cursor:pointer;border:none;align-items:center;gap:12px;padding:0 14px;font-size:14px;line-height:22px;display:inline-flex}.-eIXQa_selector:hover{background:var(--dsw-alias-interactive-bg-hover)}.-eIXQa_chevron{flex:none}";
		const tagId = "@deepseek-ai/dsh-client-locale/LanguageRow.module.css";
		if (typeof document !== "undefined" && document.querySelector("style[data-plugin-css=" + JSON.stringify(tagId) + "]") === null) {
			const tag = document.createElement("style");
			tag.dataset.plugin = "@deepseek-ai/dsh-client-locale";
			tag.dataset.pluginCss = tagId;
			tag.textContent = css;
			document.head.appendChild(tag);
		}
		var LanguageRow_module_css_default = {
			"chevron": "-eIXQa_chevron",
			"row": "-eIXQa_row",
			"rowText": "-eIXQa_rowText",
			"selector": "-eIXQa_selector",
			"title": "-eIXQa_title"
		};
		//#endregion
		//#region src/client/LanguageRow.tsx
		/**
		* Language preference row registered into the General section item slot
		* (figma 501:30011 'Setting-Cell'): title + selector pill opening the locale
		* menu. Registered by this package — the locale feature owns its own
		* settings surface.
		*/
		/**
		* Render the Language row.
		* @param props - composed slot props.
		* @returns the row element tree.
		*/
		function LanguageRow({ t, setLocale, useStore }) {
			const active = useStore((s) => s.active);
			const options = useStore((s) => s.options);
			const [open, setOpen] = (0, react.useState)(false);
			const activeLabel = options.find((o) => o.id === active)?.label ?? active;
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				className: LanguageRow_module_css_default.row,
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
					className: LanguageRow_module_css_default.rowText,
					children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						className: LanguageRow_module_css_default.title,
						children: t("language.title")
					})
				}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Menu, {
					open,
					onClose: () => {
						setOpen(false);
					},
					items: options.map((o) => ({
						id: o.id,
						label: o.label
					})),
					selectedId: active,
					onSelect: (id) => {
						setLocale(id);
						setOpen(false);
					},
					align: "end",
					portal: true,
					anchor: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
						type: "button",
						className: LanguageRow_module_css_default.selector,
						"aria-haspopup": "menu",
						"aria-expanded": open,
						onClick: () => {
							setOpen((v) => !v);
						},
						children: [activeLabel, /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconChevronDownOutlineRegular, { className: LanguageRow_module_css_default.chevron })]
					})
				})]
			});
		}
		//#endregion
		//#region src/client/settings-store.ts
		/**
		* Language row slot store: a mirror of the locale service snapshot. The
		* plugin's apply-world change listener is the only writer; the row component
		* reads via props.useStore.
		*/
		/**
		* Declares the Language row state and write surface.
		* @returns the store handle.
		*/
		function createLanguageRowStore() {
			return (0, _deepseek_ai_dsh_client_store.defineStore)({
				init: () => ({
					active: "",
					options: [],
					revision: -1
				}),
				actions: { sync: (d, active, options, revision) => {
					if (revision <= d.revision) return;
					d.active = active;
					d.options = options;
					d.revision = revision;
				} }
			});
		}
		//#endregion
		//#region src/client/ar-pack.ts
		/**
		* Arabic language pack harvested from the rc.5 client dictionaries (26 packages).
		* Registered at client boot through the open language-pack form
		* (register(ns, 'ar', dict)); keys absent here fall back to English per key.
		* GENERATED by scripts/harvest-ar-pack.mjs - safe to regenerate.
		*/
		const AR_PACK = {
			"command": {
				"search.placeholder": "بحث…",
				"search.aria": "تصفية الخيارات",
				"status.loading": "جارٍ تحميل الخيارات…",
				"status.applying": "جارٍ التطبيق…",
				"status.empty": "لا خيارات",
				"overlay.aria": "خيارات /{command}",
				"listbox.aria": "مطابقات /{command}"
			},
			"conversation": {
				"view.chat": "محادثة",
				"hint.goal": "صف الهدف لمهمة طويلة التشغيل",
				"hint.goal.active": "الهدف نشط — edit للتعديل / pause للإيقاف المؤقت / resume للاستئناف / clear للمسح",
				"placeholder.default": "أرسل رسالة إلى الوكيل",
				"placeholder.unavailable": "الجلسة غير متاحة",
				"placeholder.parentOffline": "الجلسة الأصل غير متصلة؛ لا يمكن الإرسال لكن ما زال بإمكانك إيقاف التشغيل الحالي",
				"placeholder.hero": "صف ما تريد بناءه",
				"placeholder.workspace": "اختر مساحة عمل للبدء",
				"input.commands": "الأوامر",
				"input.stop": "إيقاف التوليد",
				"input.send": "إرسال الرسالة",
				"placeholder.steerQueue": "Cmd/Ctrl+Enter يوجّه كل الرسائل المُدرجة في الطابور",
				"input.accessMode": "وضع الوصول، الحالي: {name}",
				"image.dropTitle": "اسحب الصور إلى هنا لإضافتها",
				"image.dropDesc": "حتى {count} صور، {size} لكل صورة",
				"image.dropBlocked": "لا يمكن إضافة الصور الآن",
				"image.pending": "صور بانتظار الإرسال",
				"image.openOriginal": "عرض الأصل",
				"image.openOriginalLabel": "{label}، انقر لعرض الأصل",
				"image.remove": "إزالة الصورة {name}",
				"image.scrollLeft": "تمرير الصور يساراً",
				"image.scrollRight": "تمرير الصور يميناً",
				"image.original": "الصورة الأصلية",
				"image.label": "صورة",
				"image.loadFailed": "فشل تحميل الصورة؛ انقر لإعادة المحاولة",
				"image.loading": "جارٍ تحميل الصورة…",
				"image.preview": "معاينة الصورة الأصلية",
				"image.closePreview": "إغلاق معاينة الصورة الأصلية",
				"image.serviceUnavailable": "خدمة قراءة الصور غير متاحة",
				"image.unsupportedType": "الصور المدعومة هي PNG وJPG وWebP وGIF فقط",
				"image.tooMany": "يمكن أن تتضمن الرسالة ما يصل إلى {count} صور",
				"image.fileTooLarge": "يجب أن تكون كل صورة أصغر من {size}",
				"image.totalTooLarge": "يتجاوز حجم الصور {size} إجمالاً؛ أزل بعضها وأعد المحاولة",
				"image.tooManyPixels": "دقة الصورة مرتفعة جداً؛ اضغطها وأعد المحاولة",
				"image.modelUnsupported": "النموذج الحالي لا يدعم الصور؛ بدّل إلى نموذج يدعمها",
				"image.subagentUnsupported": "جلسات الوكلاء الفرعيين لا تدعم الصور بعد",
				"image.sendFailed": "فشل إرسال الصور ({reason})؛ أعد إضافتها وحاول مجدداً",
				"context.aria": "استُخدم {percent} من السياق",
				"context.used": "من السياق المستخدم",
				"context.system": "موجه النظام",
				"context.tools": "الأدوات",
				"context.messages": "الرسائل",
				"stats.counts": "{turns} أدوار · {steps} خطوات",
				"stats.llm": "LLM {duration}",
				"stats.toolCall": "استدعاء أداة {duration}",
				"stats.ttftAverage": "متوسط أول توكن {duration}",
				"stats.tokensPerSecond": "{throughput} توكن/ث",
				"stats.cacheHit": "إصابة كاش {percent}%",
				"stats.tokens": "إدخال {input} توكن · إخراج {output} توكن",
				"settings.enter.title": "سلوك Enter أثناء الانشغال",
				"settings.enter.description": "عند الانشغال فقط؛ Cmd/Ctrl+Enter يستخدم السلوك الآخر",
				"settings.enter.queue": "إدراج في الطابور",
				"settings.enter.steer": "توجيه فوري",
				"access.confirm.title": "تمكين الوصول الكامل؟",
				"access.confirm.description": "يقلّل الوصول الكامل خطوات التأكيد ويتيح للوكيل تنفيذ المزيد من العمليات مباشرة، بما فيها العمليات الحساسة وتعديل الملفات أو الأوامر الخارجية. استخدمه فقط عندما تثق بالمهمة الحالية.",
				"access.confirm.acknowledge": "أفهم المخاطر وأرغب في المتابعة",
				"access.confirm.cancel": "إلغاء",
				"access.confirm.enable": "تمكين الوصول الكامل",
				"hero.headline": "نحو المجهول",
				"hero.preview": "معاينة",
				"hero.chooseWorkspace": "اختر مساحة عمل",
				"session.hierarchy": "تسلسل الجلسات",
				"details.title": "التفاصيل",
				"details.close": "إغلاق التفاصيل",
				"details.empty": "انقر صف أداة في تدفق الرسائل لعرض تفاصيله",
				"details.notInWindow": "هذا الاستدعاء خارج النافذة الحالية",
				"details.input": "الإدخال",
				"details.output": "الإخراج",
				"details.running": "قيد التشغيل…",
				"todo.title": "المهام",
				"todo.progress.done": "{done} مكتملة",
				"todo.progress.active": "{active} قيد التنفيذ",
				"todo.progress.pending": "{pending} بالانتظار",
				"todo.rowTitle": "تحديث قائمة المهام",
				"todo.completed": "{done}/{total} مكتملة",
				"chat.loadingHistory": "جارٍ تحميل السجل…",
				"chat.loadError": "فشل تحميل السجل: {message} ({code})",
				"chat.loadOlder": "تحميل الأقدم",
				"chat.toBottom": "العودة إلى الأسفل",
				"message.extraBlock": "كتلة محتوى إضافية",
				"message.contextInjection": "حقن سياق",
				"message.contextRecall": "استرجاع عبر الجلسات",
				"message.context.instructions.loaded": "تم التحميل",
				"message.context.instructions.added": "أُضيف",
				"message.context.instructions.updated": "تم التحديث",
				"message.context.instructions.removed": "أُزيل",
				"message.context.catalog.replaced": "فهرس الاستبدال",
				"message.context.catalog.more": "… و{count} أخرى",
				"message.context.snapshot.supersedes": "يحل محل اللقطات السابقة",
				"message.context.relay.from": "من الجلسة {session}",
				"message.context.recall.counts": "أُبقي {retained} · أُهمل {omitted}",
				"message.context.recall.truncated": "مقتطع",
				"message.compaction": "تم ضغط السياق",
				"message.compaction.running": "جارٍ ضغط السياق…",
				"message.compaction.completed": "ضُغطت {items} من عناصر السجل (~{tokens} توكن)",
				"message.compaction.expand": "انقر لعرض ملخص الضغط",
				"message.compaction.unavailable": "ملخص الضغط غير متاح",
				"message.unknownSurface": "حدث سطح غير معروف: {type}",
				"message.unknownBlock": "كتلة محتوى غير معروفة",
				"message.stopped": "تم الإيقاف",
				"message.branch": "تفرّع في محادثة جديدة",
				"message.branchUnavailable": "متاح فقط من آخر رسالة في دور مكتمل",
				"message.retry.active": "جارٍ إعادة محاولة طلب النموذج",
				"message.retry.cancelled": "أُلغيت إعادة محاولة طلب النموذج",
				"message.retry.started": "أُعيدت محاولة طلب النموذج",
				"message.retry.scheduled": "بانتظار إعادة محاولة طلب النموذج",
				"message.retry.status": "{label} ({retry}/{maximum}) · {seconds}ث",
				"message.retry.delay": "تأخير إعادة المحاولة: ",
				"message.retry.failure": "سبب الفشل: ",
				"message.turnError": "فشل هذا الدور",
				"message.maxTokens": "بلغ الإخراج حد التوكنات",
				"message.maxTokens.hint": "اقتُطعت الإجابة، وما أُنتج محفوظ في المحادثة. أرسل «تابع» ليكمل النموذج الإخراج.",
				"message.ranFor": "استغرق {duration}",
				"message.ttft": "أول توكن بعد {seconds}ث",
				"message.tokensPerSecond": "{tps} توكن/ث",
				"duration.seconds": "{seconds}ث",
				"duration.minutes": "{minutes}د {seconds}ث",
				"command.running": "قيد التنفيذ…",
				"command.failed": "فشل الأمر",
				"command.done": "اكتمل",
				"command.title": "أمر",
				"approval.waiting": "بانتظار الموافقة",
				"approval.detail.aria": "تفاصيل الموافقة",
				"approval.escalation": "الأداة {toolName} تطلب تنفيذاً بصلاحيات أعلى",
				"approval.reject": "رفض",
				"approval.allowOnce": "السماح مرة واحدة",
				"ask.rowTitle": "طرح سؤال",
				"ask.waiting": "بانتظار الإجابة",
				"ask.cancelled": "أُلغي",
				"ask.interrupted": "قُوطع",
				"ask.answered": "أُجيب {answered}/{total}",
				"bash.running": "قيد التشغيل",
				"bash.failed": "فشل",
				"bash.stopped": "توقف",
				"row.running": "قيد التشغيل",
				"row.failed": "فشل",
				"row.stopped": "توقف",
				"queue.count": "{n} رسالة في الطابور",
				"queue.edit": "تحرير رسالة الطابور",
				"queue.edit.unsupported": "تتضمن محتوى غير نصي؛ التحرير غير مدعوم بعد",
				"queue.save": "حفظ رسالة الطابور",
				"queue.cancelEdit": "إلغاء التحرير",
				"queue.remove": "حذف رسالة الطابور",
				"queue.steer": "توجيه رسالة الطابور",
				"queue.steer.unavailable": "التوجيه متاح فقط أثناء تشغيل الوكيل",
				"queue.editFailed": "فشل التحرير: قد تكون هذه الرسالة بدأت الإرسال فعلاً.",
				"queue.removeFailed": "فشل الحذف: قد تكون هذه الرسالة بدأت الإرسال فعلاً.",
				"queue.steerFailed": "فشل التوجيه، حاول مجدداً.",
				"terminal.signal": "إشارة {signal}",
				"terminal.exitCode": "رمز خروج {code}",
				"terminal.running": "قيد التشغيل",
				"terminal.failed": "فشل",
				"terminal.done": "اكتمل",
				"terminal.noOutput": "لا مخرجات",
				"terminal.collapseAria": "طي المخرجات",
				"terminal.expandAria": "توسيع بقية {n} أسطر المخرجات",
				"terminal.expandRest": "… بقية {n} أسطر",
				"json.truncated": "… مقتطع، الإجمالي {total} حرفاً",
				"clock.md": "{d}/{m}",
				"clock.ymd": "{y}-{m}-{d}"
			},
			"cordis": {
				"row.defineTitle": "تسجيل إضافة Cordis",
				"row.runTitle": "تشغيل إضافة Cordis",
				"row.updateTitle": "تحديث إضافة Cordis",
				"row.stopTitle": "إيقاف إضافة Cordis",
				"row.removeTitle": "إزالة إضافة Cordis",
				"purpose.missing": "(بلا غرض محدد)",
				"status.idle": "جاهز",
				"status.awaitingApproval": "بانتظار الموافقة",
				"status.failed": "فشل التشغيل",
				"status.clientPending": "العميل جاهز للتفعيل",
				"status.running": "قيد التشغيل",
				"status.removed": "أُزيلت",
				"status.superseded": "يتوفر تشغيل أحدث",
				"run.removed": "لم تعد هذه الحزمة موجودة",
				"run.superseded": "تتوفر بطاقة تشغيل أحدث في الأسفل",
				"panel.hint": "أدوات التحكم بالتشغيل في لوحة Cordis أعلى الإعدادات",
				"panel.plugins.aria": "إضافات Cordis",
				"panel.approvals.aria": "موافقات Cordis",
				"panel.trigger": "إضافة Cordis",
				"panel.runningCount": "{count} قيد التشغيل",
				"panel.title": "إضافات Cordis",
				"panel.empty": "لم تُعرَّف أي إضافات بعد",
				"panel.loading": "جارٍ القراءة…",
				"panel.readFailed": "فشلت قراءة قائمة الإضافات: {message}",
				"panel.group.current": "هذه الجلسة",
				"panel.group.others": "جلسات أخرى",
				"panel.version": "الإصدار",
				"panel.current": "الحالي: {packageId}",
				"panel.next": "التالي: {packageId}",
				"action.approve": "السماح",
				"action.approveOnce": "السماح بهذا الإصدار فقط",
				"action.approvePlugin": "السماح بالإصدارات المقبلة من هذه الإضافة",
				"action.decline": "رفض",
				"action.run": "تشغيل",
				"action.stop": "إيقاف",
				"action.remove": "إزالة",
				"action.retry": "إعادة المحاولة",
				"action.rollback": "تراجع",
				"render.failedAbdicated": "فشل العرض في {slot}؛ أُعيدت الواجهة الافتراضية:",
				"render.failedHeld": "فشل العرض في {slot}:",
				"a11y.defining": "جارٍ تعريف الإضافة",
				"a11y.failed": "فشل التعريف",
				"a11y.stopped": "قُوطع التعريف",
				"body.source": "مصدر الإضافة",
				"body.hostCode": "المضيف",
				"body.clientCode": "العميل",
				"body.output": "النتيجة",
				"body.copy": "نسخ",
				"body.copied": "تم النسخ"
			},
			"deliverables": {
				"produced.label": "النواتج",
				"produced.moreOne": "+ ملف واحد",
				"produced.more": "+ {count} ملفات",
				"produced.open": "فتح {name}",
				"produced.showInFolder": "إظهار في المجلد"
			},
			"feedback": {
				"action.like": "إجابة جيدة",
				"action.likeActive": "إزالة التقييم",
				"action.dislike": "إجابة سيئة",
				"action.dislikeActive": "إزالة التقييم",
				"note.open": "إضافة ملاحظة",
				"note.placeholder": "ما الذي كان جيداً، أو ما الذي سار خطأً؟ (اختياري)",
				"note.save": "حفظ",
				"note.cancel": "إلغاء",
				"note.aria": "ملاحظة التقييم",
				"error.conflict": "تغيّر هذا التقييم في مكان آخر؛ تُعرض أحدث حالة",
				"error.load": "تعذّر تحميل التقييم",
				"error.generic": "تعذّر حفظ التقييم"
			},
			"goal": {
				"phase.active": "هدف جارٍ",
				"phase.paused": "هدف متوقف مؤقتاً",
				"phase.blocked": "هدف معطَّل",
				"objective.aria": "نص الهدف",
				"commandInput.aria": "إدخال الأمر",
				"action.save": "حفظ الهدف",
				"action.cancel": "إلغاء التحرير",
				"action.pause": "إيقاف الهدف مؤقتاً",
				"action.resume": "استئناف الهدف",
				"action.edit": "تحرير الهدف",
				"action.clear": "مسح الهدف"
			},
			"job": {
				"count.live.one": "مهمة خلفية واحدة تعمل",
				"count.live.other": "{count} مهام خلفية تعمل",
				"count.idle.one": "مهمة خلفية واحدة",
				"count.idle.other": "{count} مهام خلفية",
				"list.aria": "المهام الخلفية",
				"status.running": "قيد التشغيل",
				"status.stopping": "جارٍ الإيقاف",
				"status.completed": "مكتملة",
				"status.killed": "ملغاة",
				"status.failed": "فاشلة",
				"duration.seconds": "{seconds}ث",
				"duration.minutes": "{minutes}د {seconds}ث",
				"duration.hours": "{hours}س {minutes}د",
				"duration.title.live": "تعمل منذ {duration}",
				"duration.title.done": "استغرقت {duration}"
			},
			"model": {
				"command.description": "اختر النموذج لهذه المحادثة",
				"option.loadError": "فشل تحميل الفهرس: {message}",
				"trigger.fallback": "اختر نموذجاً",
				"trigger.selectAria": "اختر نموذجاً",
				"trigger.aria": "اختيار النموذج، الحالي {model}",
				"trigger.ariaEffort": "اختيار النموذج، الحالي {model}، مستوى الاستدلال {effort}",
				"menu.aria": "النموذج ومستوى الاستدلال",
				"menu.model": "النموذج",
				"menu.effort": "مستوى الاستدلال",
				"effort.providerDefault": "افتراضي",
				"status.loading": "جارٍ تحديث قائمة النماذج…",
				"error.action": "فشلت عملية النموذج: {message}",
				"action.reload": "إعادة تحميل",
				"warning.groupLoad": "فشل تحميل {name}: {message}",
				"empty.models": "لا نماذج متاحة.",
				"blocked.composer": "هذا النموذج غير متاح — اختر نموذجاً للمتابعة",
				"empty.efforts": "لا يوفر هذا النموذج مستويات استدلال."
			},
			"plan": {
				"chip.on.aria": "وضع التخطيط مفعّل، اضغط لإيقافه",
				"chip.on.title": "وضع التخطيط مفعّل — انقر للإيقاف (/plan off)",
				"chip.off.aria": "وضع التخطيط متوقف، اضغط لتفعيله",
				"chip.off.title": "وضع التخطيط متوقف — انقر للتفعيل (/plan)"
			},
			"question": {
				"error.incomplete": "أكمل هذا السؤال أولاً.",
				"error.unanswered": "اختر خياراً أو أدخل إجابة مخصصة.",
				"nav.prev": "السؤال السابق",
				"nav.next": "السؤال التالي",
				"nav.cancel": "إغلاق كل الأسئلة",
				"option.recommended": "موصى به",
				"custom.placeholder": "اكتب إجابتك",
				"action.skip": "تخطي هذا السؤال",
				"action.next": "التالي",
				"plan.header": "مراجعة الخطة",
				"plan.approve": "الموافقة",
				"plan.decline": "الرفض",
				"plan.discuss": "ناقشها في المحادثة"
			},
			"session-log-download": {
				"dialog.preparingTitle": "جارٍ تصدير الجلسة",
				"dialog.preparingDescription": "جارٍ تحضير ملف ZIP يتضمن هذه الجلسة وجلساتها الفرعية والمرفقات.",
				"dialog.successTitle": "بدأ تنزيل الجلسة",
				"dialog.successDescription": "المتصفح ينزّل ملف ZIP للجلسة.",
				"dialog.errorTitle": "فشل تصدير الجلسة",
				"dialog.close": "إغلاق",
				"dialog.commandFailed": "تعذّر بدء تصدير الجلسة."
			},
			"settings": {
				"trigger": "الإعدادات",
				"title": "الإعدادات",
				"close": "إغلاق",
				"openDocument": "فتح ملف التهيئة",
				"openDocument.error": "تعذّر فتح ملف التهيئة",
				"general.nav": "عام"
			},
			"settings.agentPreset": {
				"title": "إعداد الوكيل",
				"description": "ينطبق على الجلسات التي تبدأها من الآن فصاعداً. الجلسات الجارية تحتفظ بالإعداد الذي بدأت به.",
				"loading": "جارٍ تحميل الإعدادات…",
				"error": "تعذّر تحميل إعدادات الوكيل.",
				"userTrust": "مخصص",
				"seatHint": "إعداد الوكيل للجلسة التي ستبدأها الآن",
				"headerHint": "إعداد الوكيل الذي تشغّله هذه الجلسة، مثبّت منذ بدئها",
				"nav": "إعدادات الوكيل",
				"sectionIntro": "الإعداد هو تركيبة الإضافات التي يشغّلها وكيل الجلسة — أدواته وموجهه وقدراته. ",
				"builtIn": "مدمج",
				"setDefault": "تعيين كافتراضي",
				"view": "عرض",
				"presetStandardName": "الوضع القياسي",
				"presetStandardDescription": "وكيل برمجة كامل القدرات: تحرير الملفات، الصدفة، البحث في الملفات والويب، المهارات، التخطيط، الأهداف، الوكلاء الفرعيون، وسير العمل.",
				"presetCodeName": "وضع الكود",
				"presetCodeDescription": "كل قدرات الوضع القياسي، مع أدوات مكشوفة عبر Code Mode SDK ليجمع النموذج عمليات متعددة الخطوات في برنامج TypeScript واحد.",
				"presetMinimalName": "الوضع الأدنى",
				"presetMinimalDescription": "وكيل برمجة بأداتين فقط: bash دائم وstr_replace_editor.",
				"presetCordisName": "وضع الإنشاء",
				"presetCordisDescription": "مصمم لإنشاء إعدادات وكلاء مخصصة: كل قدرات الوضع القياسي إضافة إلى فحص وقت التشغيل وتجارب الإضافات وإرشاد تأليف الإعدادات.",
				"duplicate": "نسخ",
				"duplicateUnavailable": "لا يوجد دليل إعدادات قابل للكتابة في هذا النشر",
				"delete": "حذف",
				"presetId": "المعرّف",
				"presetIdPlaceholder": "my-agent",
				"displayName": "الاسم",
				"displayNamePlaceholder": "يظهر في المنتقي؛ يُستخدم المعرّف افتراضياً",
				"inUse": "قيد الاستخدام",
				"builtInGroup": "مدمجة",
				"customGroup": "مخصصة",
				"noDescription": "لا وصف.",
				"brokenBadge": "فشل التحميل",
				"brokenNoCopy": "لا يمكن نسخ إعداد فشل تحميله",
				"copyOf": "منسوخ من",
				"composition": "التركيبة (agent.cordis.yml)",
				"cancel": "إلغاء",
				"close": "إغلاق",
				"retry": "إعادة المحاولة",
				"copyTitle": "نسخ الإعداد",
				"copyIntro": "يُنسخ الإعداد كاملاً على هذا الجهاز. يصبح المعرّف اسم الدليل ولا يمكن تغييره لاحقاً؛ ",
				"create": "إنشاء",
				"creating": "جارٍ الإنشاء…",
				"creatorDraft": "صِغ إعداداً مخصصاً بوضع الإنشاء",
				"openLocation": "فتح المجلد",
				"showLocation": "إظهار المسار",
				"revealedPathLabel": "ملفات الإعداد:",
				"idRequired": "أدخل معرّفاً للإعداد.",
				"idInvalid": "استخدم أحرفاً لاتينية صغيرة وأرقاماً وشرطات، بدءاً بحرف أو رقم.",
				"idTaken": "توجد إعدادات بهذا المعرّف بالفعل.",
				"deleteTitle": "حذف هذا الإعداد؟",
				"deleteDescription": "سيُحذف دليل الإعداد. الجلسات التي تشغّله الآن تستمر بالعمل؛ الجلسات الجديدة لن تستطيع اختياره.",
				"deleteConfirm": "حذف",
				"deleting": "جارٍ الحذف…"
			},
			"settings.models": {
				"nav": "النماذج",
				"title": "النماذج",
				"intro": "أدخل مفاتيح API لاستخدام نماذج المزودين التاليين.",
				"edit": "تحرير",
				"editProvider": "تحرير {provider}",
				"remove": "حذف",
				"removeProvider": "حذف {provider}",
				"deleteTitle": "حذف {provider}؟",
				"deleteDescription": "حذف {provider} يزيل تهيئته. أي بيانات اعتماد يستخدمها تُدار في مكان آخر وستبقى محفوظة.",
				"deleteDescriptionWithCredential": "حذف {provider} يزيل تهيئته ومفتاح API المخزّن.",
				"deleteConfirm": "حذف {provider}",
				"deleting": "جارٍ حذف {provider}…",
				"add": "إضافة مزود",
				"provider": "المزود",
				"close": "إغلاق",
				"cancel": "إلغاء",
				"apply": "تطبيق",
				"applying": "جارٍ التطبيق…",
				"savedProvider": "تم حفظ {provider}.",
				"credentialConfigured": "مفتاح API مُهيَّأ",
				"credentialMissing": "مفتاح API مفقود",
				"readOnly": "مستند الإعدادات للقراءة فقط في هذا النشر.",
				"loadFailed": "فشل تحميل دليل المزودين",
				"conflict": "غيّر شخص آخر هذه الإعدادات أثناء بقاء البطاقة مفتوحة. أغلقها وأعد فتحها لتحرير القيم الحالية.",
				"retry": "إعادة المحاولة",
				"keyInput": "مفتاح API",
				"keyPlaceholder": "أدخل مفتاح API",
				"keyPlaceholderNative": "أدخل مفتاح API، أو اتركه فارغاً لاستخدام مصادقة البيئة",
				"keyStored": "مُهيَّأ — أدخل قيمة جديدة للاستبدال",
				"keyEnvLocked": "توفره بيئة التشغيل (للقراءة فقط)",
				"customized": "إعدادات مخصصة",
				"baseUrl": "العنوان الأساسي",
				"baseUrlDefault": "افتراضي المزود",
				"models": "النماذج",
				"modelsInherited": "استخدام افتراضيات المحوّل",
				"modelsCustomized": "فهرس نماذج مخصص",
				"resetModels": "استعادة الافتراضيات",
				"model": "النموذج",
				"modelId": "معرّف النموذج",
				"modelName": "الاسم المعروض",
				"modelNamePlaceholder": "يُستخدم معرّف النموذج عند الفراغ",
				"contextWindow": "نافذة السياق",
				"contextWindowPlaceholder": "يُستخدم افتراضي المزود",
				"maxTokens": "حد توكنات الإخراج",
				"maxTokensPlaceholder": "يُستخدم افتراضي المزود",
				"modelAdvanced": "القدرات",
				"addModel": "إضافة نموذج",
				"removeModel": "حذف النموذج",
				"modelsEmpty": "لن تظهر أي نماذج في المنتقي. المعرّفات غير المدرجة يمكن إرسالها مباشرة.",
				"keyBlank": "أدخل مفتاح API، أو اترك الحقل فارغاً للإبقاء على المخزّن.",
				"keyBlankNew": "أدخل مفتاح API، أو اترك الحقل فارغاً إن كان هذا المزود يصادق بطريقة أخرى.",
				"keyIllegalCharacters": "تنسيق مفتاح API غير صالح. تحقق منه.",
				"modelIdRequired": "معرّف النموذج مطلوب.",
				"modelIdDuplicate": "يجب أن يكون معرّف النموذج فريداً.",
				"modelNameInvalid": "لا يمكن أن يكون الاسم المعروض فارغاً.",
				"modelContextInvalid": "يجب أن تكون نافذة السياق عدداً موجباً، مثل 131072 أو 256K أو 1M.",
				"modelMaxTokensInvalid": "يجب أن يكون حد توكنات الإخراج عدداً موجباً، مثل 8192 أو 64K أو 1M.",
				"advancedHint": "الحقول الأخرى في settings.yaml؛ حرّر ذلك القسم مباشرة.",
				"modelCapacityInvalid": "يجب أن تكون السعة رقماً، مع لاحقة K أو M اختيارياً.",
				"modelDuplicate": "لا يمكن تكرار معرّف النموذج.",
				"modelContextWindow": "نافذة السياق",
				"modelMaxTokens": "حد توكنات الإخراج",
				"fetchModels": "جلب النماذج المتاحة",
				"fetching": "جارٍ سؤال المزود…",
				"fetchNeedsBaseUrl": "أدخل العنوان الأساسي أولاً ثم اجلب.",
				"fetchEmpty": "لم يُدرج المزود أي نماذج. أضفها يدوياً.",
				"fetchTitle": "اختر النماذج لإضافتها",
				"fetchDescription": "هذه هي النماذج المتاحة لدى هذا المزود. اختر ما تريد إضافته.",
				"fetchAdopt": "إضافة المحدد",
				"customAdd": "إضافة مزود مخصص",
				"customTitle": "مزود مخصص",
				"customTag": "مخصص",
				"customRoute": "معرّف المزود",
				"customRouteHint": "معرّف بأحرف لاتينية صغيرة يبدأ بحرف، يسمّي هذا المزود بشكل فريد في الطلبات واسم بيانات اعتماده.",
				"customRouteInvalid": "ابدأ بحرف لاتيني صغير؛ ثم أحرف صغيرة وأرقام وشرطات.",
				"customRouteTaken": "يستخدم مزود آخر هذا المعرّف بالفعل.",
				"customDisplayName": "الاسم المعروض",
				"customApi": "بروتوكول API",
				"customApiUnset": "غير محدد",
				"customNeedsBaseUrl": "يحتاج المزود المخصص إلى عنوان أساسي.",
				"customNeedsModels": "يحتاج المزود المخصص إلى نموذج واحد على الأقل.",
				"create": "إنشاء مزود",
				"creating": "جارٍ الإنشاء…",
				"welcomeError": "تعذّر حفظ الإقرار. حاول مجدداً.",
				"onboardingTitle": "أضف مفتاح API للبدء",
				"onboardingDescription": "هيّئ مزود DeepSeek الرسمي لتبدأ البناء.",
				"onboardingLater": "تهيئة لاحقاً",
				"onboardingSave": "حفظ ومتابعة",
				"onboardingSaving": "جارٍ الحفظ…",
				"keyRequired": "أدخل مفتاح API للمتابعة."
			},
			"settings.permission": {
				"title": "الأذونات",
				"description": "اختر وضع الأذونات الافتراضي للجلسات الجديدة",
				"loading": "جارٍ التحميل",
				"unavailable": "غير متاح",
				"confirm.title": "تمكين الوصول الكامل؟",
				"confirm.description": "يتيح الوصول الكامل للجلسات الجديدة تقليل خطوات التأكيد وتنفيذ المزيد من العمليات مباشرة، بما فيها العمليات الحساسة وتعديل الملفات أو الأوامر الخارجية. استخدمه فقط عندما تثق بالمهام اللاحقة.",
				"confirm.acknowledge": "أفهم المخاطر وأرغب في المتابعة",
				"confirm.cancel": "إلغاء",
				"confirm.enable": "تمكين الوصول الكامل"
			},
			"settings.pluginInventory": {
				"tab": "قائمة الإضافات",
				"loading": "جارٍ قراءة الإضافات…",
				"error": "الإضافات غير متاحة مؤقتاً.",
				"retry": "إعادة المحاولة",
				"search": "البحث في الإضافات",
				"catalog": "قائمة الإضافات",
				"empty": "لا إضافات متاحة.",
				"emptySearch": "لا إضافات مطابقة.",
				"enabledTag": "مفعّلة",
				"disabledTag": "معطّلة",
				"configuration": "التهيئة",
				"cordis": "حالة Cordis",
				"unobserved": "غير محمّلة",
				"pending": "بانتظار الاعتماديات",
				"loadingPhase": "جارٍ التحميل",
				"active": "محمّلة",
				"failed": "فشل التحميل",
				"unloading": "جارٍ إلغاء التحميل"
			},
			"settings.plugins": {
				"nav": "الإضافات",
				"title": "الإضافات",
				"intro": "هيّأ وافحص الإضافات المثبتة في هذا النشر.",
				"tabs": "طرق عرض الإضافات",
				"configurableTab": "تهيئة الإضافات",
				"empty": "لا يعرض هذا النشر أي إعدادات إضافات.",
				"overridden": "مُتجاوزة",
				"reset": "استعادة الافتراضي",
				"readOnly": "يخزّن هذا النشر الإعدادات للقراءة فقط.",
				"expand": "إظهار الإعدادات",
				"collapse": "إخفاء الإعدادات",
				"save": "حفظ",
				"saving": "جارٍ الحفظ…",
				"discard": "تجاهل التغييرات",
				"unsaved": "غير محفوظة",
				"saveFailed": "لم يقبل هذا النشر هذه القيم؛ أُبقيت لتصححها.",
				"invalidNumber": "أدخل رقماً، أو اتركه فارغاً لاستخدام الافتراضي.",
				"bashTitle": "الصدفة",
				"bashDescription": "يحدّ كل أمر يشغّله الوكيل.",
				"bashTimeoutMs": "مهلة الأمر (بالمللي ثانية)",
				"bashTimeoutMsHint": "كم يُسمح للأمر الواحد بالعمل قبل إنهائه.",
				"bashMaxOutputBytes": "سقف الإخراج لكل تدفق (بالبايتات)",
				"bashMaxOutputBytesHint": "ما يتجاوز ذلك يُحوَّل إلى ملف مؤقت بدل أن يُفقد.",
				"agentLoopTitle": "حلقة الوكيل",
				"agentLoopDescription": "كيف يوزّع الوكيل استدعاءات الأدوات.",
				"agentLoopMaxParallel": "استدعاءات الأدوات المتوازية",
				"agentLoopMaxParallelHint": "الحد الأعلى للاستدعاءات الآمنة المتوازية في خطوة واحدة.",
				"webSearchTitle": "البحث في الويب",
				"webSearchDescription": "مزود بحث DeepSeek.",
				"webSearchApiKey": "مفتاح API",
				"webSearchApiKeyHint": "يُخزَّن خارج ملف الإعدادات. اتركه فارغاً للإبقاء على المفتاح الحالي.",
				"webSearchApiKeySet": "المفتاح مُهيَّأ.",
				"webSearchApiKeyUnset": "لا مفتاح مُهيَّأً؛ البحث غير متاح حتى تُهيّئ واحداً.",
				"webSearchBaseUrl": "نقطة النهاية",
				"webSearchBaseUrlHint": "اتركه فارغاً لاستخدام افتراضي المزود.",
				"webSearchMaxUses": "حد عمليات البحث لكل طلب",
				"webSearchMaxUsesHint": "كم مرة يجوز لطلب واحد أن يبحث قبل وجوب الإجابة."
			},
			"settings.theme": {
				"appearance.title": "المظهر",
				"appearance.light": "فاتح",
				"appearance.dark": "داكن",
				"appearance.system": "حسب النظام"
			},
			"sidebar": {
				"session.new": "جلسة جديدة",
				"session.new.label": "إنشاء جلسة جديدة",
				"toggle.open": "فتح الشريط الجانبي",
				"toggle.collapse": "طيّ الشريط الجانبي"
			},
			"skill": {
				"row.running": "جارٍ تحميل المهارة",
				"row.failed": "فشل تحميل المهارة",
				"row.stopped": "أُوقف تحميل المهارة",
				"row.instructions": "التعليمات",
				"menu.userOnly": "للمستخدم فقط"
			},
			"slash.menu": {
				"command": "الأوامر",
				"skill": "المهارات",
				"subagent": "الوكلاء الفرعيون",
				"loading": "جارٍ التحميل…",
				"suggestions.aria": "اقتراحات المشغلات"
			},
			"subagent": {
				"diagnostic.corrupt": "سجل جلسة تالف",
				"diagnostic.unsupported": "إصدار سجل وكيل فرعي غير مدعوم",
				"diagnostic.unavailable": "سجل الجلسة غير متاح مؤقتاً",
				"duration.seconds": "{seconds}ث",
				"duration.minutes": "{minutes}د {seconds}ث",
				"duration.hours": "{hours}س {minutes}د {seconds}ث",
				"duration.days": "{days} يوم",
				"duration.daysHours": "{days} يوم {hours} ساعة",
				"duration.months": "~{months} شهر",
				"duration.monthsDays": "~{months} شهر {days} يوم",
				"duration.years": "~{years} سنة",
				"duration.yearsMonths": "~{years} سنة {months} شهر",
				"duration.exactDays": "{days} يوم {hours} ساعة {minutes} د {seconds} ث",
				"duration.exactTitle": "إجمالي مدة النشاط: {duration}",
				"loading.label": "جارٍ تحميل الوكلاء الفرعيين…",
				"loading.aria": "جارٍ تحميل الوكلاء الفرعيين",
				"load.error": "تعذّر تحميل الوكلاء الفرعيين",
				"retry": "إعادة المحاولة",
				"mode.oneShot": "أحادي المهمة",
				"mode.continuable": "قابل للاستمرار",
				"activity.running": "قيد التشغيل",
				"activity.inactive": "غير مشتغل حالياً",
				"branch.collapse": "طيّ متفرعات {label}",
				"branch.expand": "توسيع متفرعات {label}",
				"count.total.one": "وكيل فرعي واحد",
				"count.total.other": "{count} وكلاء فرعيين",
				"count.running.one": "وكيل فرعي واحد يعمل",
				"count.running.other": "{count} وكلاء فرعيين يعملون",
				"tree.aria": "جلسات الوكلاء الفرعيين",
				"readonly.oneShot.title": "سجل وكيل فرعي أحادي المهمة",
				"readonly.title": "هذا الوكيل الفرعي للقراءة فقط مؤقتاً",
				"readonly.oneShot.body": "المهام الأحادية لا تقبل متابعات؛ راجع سجل التنفيذ الكامل هنا.",
				"readonly.body": "الجلسة الأصل غير متصلة؛ أعد فتحها لمتابعة إرسال الرسائل."
			},
			"trajectory": {
				"view.trajectory": "المسار",
				"toolbar.aria": "شريط أدوات المسار",
				"toolbar.duration": "المدة",
				"toolbar.useActualDuration": "استخدام المدة الفعلية",
				"toolbar.useEqualWidth": "استخدام عمليات متساوية العرض",
				"toolbar.actualTime": "الوقت الفعلي",
				"toolbar.turns": "الأدوار",
				"toolbar.expandTurns": "توسيع الأدوار",
				"toolbar.collapseTurns": "طيّ الأدوار",
				"toolbar.calls": "الاستدعاءات",
				"toolbar.expandCalls": "توسيع الاستدعاءات",
				"toolbar.collapseCalls": "طيّ الاستدعاءات",
				"toolbar.search": "البحث في المسار",
				"toolbar.searchPlaceholder": "بحث"
			},
			"workflowRun": {
				"run.title": "{name}",
				"run.members.one": "عضو واحد",
				"run.members.other": "{count} أعضاء",
				"run.empty": "لم يبدأ أي عضو",
				"phase.unassigned": "بلا مرحلة",
				"phase.empty": "اسم مرحلة فارغ",
				"statusCount.running": "قيد التشغيل {count}",
				"statusCount.completed": "مكتمل {count}",
				"statusCount.failed": "فاشل {count}",
				"statusCount.cancelled": "ملغى {count}",
				"statusCount.interrupted": "مقاطَع {count}",
				"member.empty": "اسم عضو فارغ",
				"member.open": "فتح {name}",
				"status.running": "قيد التشغيل",
				"status.completed": "مكتمل",
				"status.failed": "فاشل",
				"status.cancelled": "ملغى",
				"status.interrupted": "مقاطَع"
			},
			"workspace": {
				"group.ungrouped": "غير مُجمَّعة",
				"session.new": "جلسة جديدة",
				"section.workspaces": "مساحات العمل",
				"section.sessions": "الجلسات",
				"viewOptions.label": "خيارات العرض",
				"groupBy.label": "تجميع حسب",
				"groupBy.workspace": "مساحة العمل",
				"groupBy.flat": "قائمة واحدة",
				"orderBy.label": "ترتيب حسب",
				"orderBy.manual": "يدوي",
				"orderBy.updated": "آخر تحديث",
				"sessions.expand": "إظهار {n} جلسات أخرى",
				"sessions.collapse": "إظهار أقل",
				"empty.none": "لا جلسات بعد",
				"empty.noMatches": "لا نتائج مطابقة",
				"workspace.add": "إضافة مساحة عمل",
				"search.sessions.aria": "البحث في الجلسات",
				"search.placeholder": "ابحث في الجلسات…",
				"search.clear": "مسح البحث",
				"search.results.aria": "نتائج البحث",
				"search.pending": "جارٍ البحث في سجل الجلسات…",
				"search.unavailable": "البحث في المحتوى غير متاح مؤقتاً؛ تُعرض مطابقات الأسماء فقط.",
				"search.noMatches": "لا جلسات مطابقة",
				"search.hasMore": "تُعرض أول {n} نتيجة فقط؛ ضيّق نطاق البحث.",
				"menu.addWorkspace": "إضافة مساحة عمل…",
				"picker.loading": "جارٍ تحميل مساحات العمل…",
				"conflict.named": "توجد مساحة عمل باسم «{name}» بالفعل.",
				"folderError.title": "تعذّر فتح المجلد",
				"folderError.retry": "اختر مجدداً",
				"rename": "إعادة تسمية",
				"rename.workspace.title": "إعادة تسمية مساحة العمل",
				"rename.session.title": "إعادة تسمية الجلسة",
				"field.workspaceName": "اسم مساحة العمل",
				"field.sessionName": "اسم الجلسة",
				"delete.workspace": "حذف مساحة العمل",
				"delete.desc": "سيؤدي هذا إلى إزالة «{name}» من قائمة مساحات العمل. سيبقى المجلد وسجلات الجلسات، وستظهر جلساتها تحت «غير مُجمَّعة».",
				"delete.pending": "جارٍ حذف مساحة العمل…",
				"menu.fork": "تفريع الجلسة",
				"menu.archiveSession": "أرشفة الجلسة",
				"sessions.count.one": "جلسة واحدة",
				"sessions.count.other": "{n} جلسات",
				"actions.workspace.aria": "إجراءات مساحة العمل «{name}»",
				"actions.session.aria": "إجراءات الجلسة «{name}»",
				"actions.newSession.aria": "جلسة جديدة في «{name}»",
				"status.running": "قيد التشغيل",
				"status.subagentsRunning.one": "وكيل فرعي واحد يعمل",
				"status.subagentsRunning.other": "{n} وكلاء فرعيين يعملون",
				"status.idle": "خامل",
				"status.waitingApproval": "بانتظار الموافقة",
				"status.planReview": "خطة بانتظار المراجعة",
				"status.waitingAnswer": "بانتظار الإجابة",
				"status.completed": "مكتملة",
				"hover.created": "أُنشئت {time}",
				"hover.copied": "تم النسخ",
				"date.ymd": "{y}-{m}-{d}",
				"time.now": "الآن",
				"time.minutes": "{n} د",
				"time.hours": "{n} س",
				"time.days": "{n} يوم",
				"time.months": "{n} شهر",
				"time.years": "{n} سنة",
				"time.ago": "قبل {t}"
			}
		};
		//#endregion
		//#region src/client/ar-chat.ts
		/**
		* Arabic dictionary for the chat namespace (`chat`).
		*
		* AR_PACK is generated from the rc.5 harvest and stops at the packages that
		* existed then; the Chat module's own copy was never part of it, so every
		* transcript label (turn-process header, step summaries, usage, settings rows)
		* fell back to English under an otherwise Arabic UI. This overlay supplies
		* those keys directly. Keys omitted here still fall back to English per key.
		*/
		const AR_CHAT = {
			"message.stepProcess.thinking": "جارٍ تحليل الطلب",
			"message.stepProcess.read": "جارٍ قراءة الملفات",
			"message.stepProcess.readImage": "جارٍ قراءة الصور",
			"message.stepProcess.write": "جارٍ كتابة الملفات",
			"message.stepProcess.search": "جارٍ البحث في الكود",
			"message.stepProcess.edit": "جارٍ تعديل الملفات",
			"message.stepProcess.commands": "جارٍ تشغيل الأوامر",
			"message.stepProcess.code": "جارٍ تشغيل الكود",
			"message.stepProcess.webSearch": "جارٍ البحث في الويب",
			"message.stepProcess.webFetch": "جارٍ زيارة صفحات الويب",
			"message.stepProcess.subagents": "جارٍ تنسيق الوكلاء الفرعيين",
			"message.stepProcess.plan": "جارٍ تحديث الخطة",
			"message.stepProcess.questions": "بانتظار إجرائك",
			"message.stepProcess.tools": "جارٍ استدعاء الأدوات",
			"message.stepProcess.prepare.read": "تجهيز قراءة الملفات",
			"message.stepProcess.prepare.readImage": "تجهيز قراءة الصور",
			"message.stepProcess.prepare.write": "تجهيز كتابة الملفات",
			"message.stepProcess.prepare.search": "تجهيز البحث في الكود",
			"message.stepProcess.prepare.edit": "تجهيز تعديل الملفات",
			"message.stepProcess.prepare.commands": "تجهيز تشغيل الأوامر",
			"message.stepProcess.prepare.code": "تجهيز تشغيل الكود",
			"message.stepProcess.prepare.webSearch": "تجهيز البحث في الويب",
			"message.stepProcess.prepare.webFetch": "تجهيز زيارة صفحات الويب",
			"message.stepProcess.prepare.subagents": "تجهيز تنسيق الوكلاء الفرعيين",
			"message.stepProcess.prepare.plan": "تجهيز تحديث الخطة",
			"message.stepProcess.prepare.questions": "تجهيز الأسئلة",
			"message.stepProcess.prepare.tools": "تجهيز استدعاءات الأدوات",
			"message.stepProcess.done.thinking": "اكتمل تحليل الطلب",
			"message.stepProcess.done.read": "قُرئت الملفات",
			"message.stepProcess.done.readImage": "قُرئت الصور",
			"message.stepProcess.done.write": "كُتبت الملفات",
			"message.stepProcess.done.search": "تم البحث في الكود",
			"message.stepProcess.done.edit": "عُدّلت الملفات",
			"message.stepProcess.done.commands": "شُغّلت الأوامر",
			"message.stepProcess.done.code": "شُغّل الكود",
			"message.stepProcess.done.webSearch": "تم البحث في الويب",
			"message.stepProcess.done.webFetch": "زُيرت صفحات الويب",
			"message.stepProcess.done.subagents": "نُسّق الوكلاء الفرعيون",
			"message.stepProcess.done.plan": "حُدّثت الخطة",
			"message.stepProcess.done.questions": "طُرحت الأسئلة",
			"message.stepProcess.done.tools": "استُدعيت الأدوات",
			"message.stepProcess.joinTwo": "{first} و{second}",
			"message.stepProcess.comma": "، ",
			"message.stepProcess.sharedPrefix": "",
			"message.stepProcess.more": "{title}، إلخ.",
			"message.trigger.request": "طُلب تنفيذ",
			"message.trigger.goal": "متابعة الهدف",
			"message.trigger.agent": "وردت رسالة مهمة",
			"message.trigger.team": "وردت رسالة من الفريق",
			"message.trigger.subagent": "حُدّثت حالة مهمة فرعية",
			"message.trigger.github": "ورد حدث من GitHub",
			"message.trigger.webhook": "ورد حدث خارجي",
			"message.trigger.schedule": "مهمة آلية",
			"message.trigger.job": "حُدّثت مهمة خلفية",
			"message.trigger.plugin": "حُدّثت حالة إضافة",
			"message.trigger.explanation": "هذا الإشعار أطلق هذا الرد.",
			"message.turnProcess.worked": "اكتمل",
			"message.turnProcess.took": "اكتمل في ",
			"message.turnProcess.failed": "فشل",
			"message.turnProcess.thoughtForAWhile": "فكّر لبعض الوقت",
			"message.turnProcess.separator": " · ",
			"message.turnProcess.toolCalls.one": "استدعاء أداة واحد",
			"message.turnProcess.toolCalls.other": "{count} استدعاءات أدوات",
			"message.turnProcess.messages.one": "رسالة واحدة",
			"message.turnProcess.messages.other": "{count} رسائل",
			"message.turnProcess.subagents.one": "وكيل فرعي واحد",
			"message.turnProcess.subagents.other": "{count} وكلاء فرعيين",
			"message.think": "تفكير",
			"message.stopped": "متوقف",
			"message.taskStopped": "توقفت المهمة",
			"message.turnError": "فشل هذا الدور",
			"message.maxTokens": "تم الوصول إلى حد رموز الإخراج",
			"message.maxTokens.hint": "قُطع الرد؛ الناتج السابق محفوظ في المحادثة. أرسل «تابع» ليستأنف النموذج.",
			"message.tokensPerSecond": "{tps} رمز/ث",
			"message.branch": "إنشاء فرع لمحادثة جديدة",
			"message.branchUnavailable": "متاح فقط على آخر رسالة في دور مكتمل",
			"message.turnUsage.title": "استهلاك الدور",
			"message.turnUsage.consumed": "الاستهلاك {total}",
			"message.turnUsage.model": "المزوّد / النموذج",
			"message.turnUsage.cacheHit": "إصابة الكاش",
			"message.turnUsage.input": "إدخال غير مخزّن",
			"message.turnUsage.cacheRead": "إدخال مخزّن",
			"message.turnUsage.cacheWrite": "كتابة الكاش",
			"message.turnUsage.output": "الإخراج",
			"message.turnUsage.reasoning": " ({tokens} استدلال)",
			"message.turnUsage.count": "{count} رمز",
			"view.chat": "محادثة",
			"image.open": "عرض الصورة كاملة",
			"image.loading": "جارٍ تحميل الصورة…",
			"image.failed": "معاينة الصورة غير متاحة",
			"image.dialog": "معاينة الصورة",
			"image.close": "إغلاق معاينة الصورة",
			"number.groupSeparator": ",",
			"duration.compactSeconds": "{seconds} ث",
			"duration.compactMinutes": "{minutes} د {seconds} ث",
			"duration.milliseconds": "{milliseconds} م.ث",
			"duration.secondUnit": "ث",
			"duration.minuteUnit": "د ",
			"duration.hourUnit": "س ",
			"stats.counts": "{turns} أدوار {steps} خطوات",
			"stats.cacheHit": "إصابة الكاش {percent}%",
			"stats.dialog.title": "إحصاءات الجلسة",
			"stats.dialog.usageTitle": "استهلاك الرموز",
			"stats.dialog.llmTime": "زمن النموذج",
			"stats.dialog.toolTime": "زمن الأدوات",
			"stats.dialog.ttft": "متوسط زمن أول رمز (TTFT)",
			"stats.dialog.speed": "رموز في الثانية (TPS)",
			"chat.loadingHistory": "جارٍ تحميل السجل…",
			"chat.loadError": "تعذّر تحميل السجل: {message} ({code})",
			"chat.loadOlder": "تحميل الأقدم",
			"chat.toBottom": "العودة إلى الأسفل",
			"chat.deepDiving": "تعمّق",
			"chat.deepDivingFor": "تعمّق منذ {duration} ···",
			"chat.turnNavigation.label": "تنقّل الأدوار",
			"chat.turnNavigation.jump": "الانتقال إلى الدور {turn}",
			"chat.turnNavigation.jumpLoad": "تحميل الدور {turn} والانتقال إليه",
			"chat.turnNavigation.turn": "الدور {turn}",
			"settings.performance.title": "الأداء والاستهلاك",
			"settings.performance.description": "اختر مقدار معلومات الأداء والاستهلاك المعروضة",
			"settings.performance.compact": "موجز",
			"settings.performance.detailed": "مفصّل",
			"settings.links.title": "فتح روابط المحادثة في",
			"settings.links.description": "اختر أين تُفتح روابط الويب",
			"settings.links.sidebar": "الشريط الجانبي داخل التطبيق",
			"settings.links.newTab": "المتصفح الافتراضي",
			"settings.transcript.title": "تفاصيل العمل",
			"settings.transcript.description": "اختر مقدار تفاصيل استدعاءات الأدوات المعروضة",
			"settings.collapse.title": "وقت طيّ تفاصيل العمل",
			"settings.collapse.description": "اختر وقت طيّ تفاصيل العمل تلقائيًا",
			"settings.collapse.completion": "عند اكتمال الرد",
			"settings.collapse.nextInput": "عند الرسالة التالية",
			"settings.transcript.compact": "موجز",
			"settings.transcript.standard": "قياسي",
			"settings.transcript.detailed": "مفصّل",
			"settings.transcript.verbose": "كامل التفاصيل",
			"command.running": "جارٍ التنفيذ…",
			"command.failed": "فشل الأمر",
			"command.done": "اكتمل",
			"command.title": "الأمر",
			"row.running": "قيد التشغيل",
			"row.failed": "فشل",
			"json.truncated": "… مقطوع، الإجمالي {total} حرفًا",
			"clock.md": "{d}/{m}",
			"clock.ymd": "{y}-{m}-{d}"
		};
		//#endregion
		//#region src/client/ar-extra.ts
		/**
		* Arabic UI pack, edition 2.2 — settings, buttons, navigation and pages the
		* original Arabic pack did not cover.
		*
		* Registered through the same open language-pack form as `ar-pack.ts`:
		* `locale.register(ns, 'ar', dict)`. `ar-pack.ts` stays a generated artifact
		* (scripts/harvest-ar-pack.mjs); this file is the hand-maintained addition, and
		* per-key English fallback still applies for anything absent here.
		*/
		const AR_EXTRA = {
			"approval": {
				"waiting": "في انتظار الموافقة",
				"detail.aria": "تفاصيل الموافقة",
				"escalation": "الأداة {toolName} تطلب تنفيذًا مميزًا",
				"reject": "رفض",
				"allowOnce": "السماح مرة واحدة"
			},
			"chat": {
				"message.stepProcess.comma": "، ",
				"message.turnProcess.worked": "مكتملة",
				"message.turnProcess.failed": "فشل",
				"settings.performance.title": "الأداء والاستخدام",
				"settings.performance.description": "اختر مقدار معلومات الأداء والاستخدام المعروضة",
				"settings.performance.compact": "مختصر",
				"settings.performance.detailed": "تفصيلي",
				"settings.links.title": "فتح روابط المحادثة في",
				"settings.links.description": "اختر مكان فتح روابط الويب",
				"settings.links.sidebar": "الشريط الجانبي داخل التطبيق",
				"settings.links.newTab": "المتصفح الافتراضي",
				"settings.transcript.title": "تفاصيل العمل",
				"settings.transcript.description": "اختر مقدار التفاصيل المعروضة لاستدعاءات الأدوات",
				"settings.collapse.title": "متى تُطوى تفاصيل العمل",
				"settings.collapse.description": "اختر متى تُطوى تفاصيل العمل تلقائيًا",
				"settings.collapse.completion": "عند الاكتمال",
				"settings.collapse.nextInput": "عند الرسالة التالية",
				"settings.transcript.compact": "مختصر",
				"settings.transcript.standard": "قياسي",
				"settings.transcript.detailed": "تفصيلي",
				"settings.transcript.verbose": "مفصّل",
				"message.referenceSeparator": "، ",
				"message.compaction.commandTitle": "compact",
				"command.done": "مكتملة",
				"row.running": "قيد التشغيل",
				"row.failed": "فشل",
				"clock.ymd": "{y}-{m}-{d}"
			},
			"command": {
				"section.add": "إضافة",
				"section.commands": "الأوامر",
				"label.goal": "الهدف",
				"label.plan": "الخطة",
				"label.feedback": "الملاحظات",
				"label.compact": "ضغط",
				"label.permission": "الأذونات",
				"label.export": "تصدير",
				"description.goal": "تعيين هدف لمهمة طويلة الأمد أو عرضه",
				"description.plan": "الدخول إلى وضع الخطة أو الخروج منه",
				"description.feedback": "تسجيل ملاحظات حول هذه الجلسة",
				"description.compact": "ضغط سجل المحادثة الأقدم",
				"description.permission": "تبديل إعداد الأذونات المسبق (وضع العزل + سياسة الموافقة)",
				"description.export": "تنزيل سجل هذه الجلسة كأرشيف ZIP",
				"token.goal": "goal",
				"token.plan": "plan",
				"token.feedback": "feedback",
				"token.compact": "compact",
				"token.permission": "permission",
				"token.export": "export",
				"search.placeholder": "بحث…",
				"search.aria": "تصفية الخيارات",
				"status.loading": "جارٍ تحميل الخيارات…",
				"status.applying": "جارٍ التطبيق…",
				"status.empty": "لا خيارات",
				"overlay.aria": "خيارات /{command}",
				"listbox.aria": "مطابقات /{command}",
				"notice.attachmentsUnsupported": "لا يقبل الأمر /{command} المرفقات؛ أزل المرفقات أولاً"
			},
			"conversation": {
				"image.label": "صورة",
				"todo.status.completed": "مكتملة",
				"detail.state": "الحالة",
				"detail.todo.completed": "مكتملة",
				"detail.goal.complete": "مكتملة",
				"detail.schedule.once": "مرة واحدة",
				"detail.schedule.frequency": "التكرار",
				"detail.schedule.deleted": "محذوفة",
				"detail.schedule.count": "{count} من التذكيرات",
				"detail.weekday.1": "الاثنين",
				"detail.weekday.2": "الثلاثاء",
				"detail.weekday.3": "الأربعاء",
				"detail.weekday.4": "الخميس",
				"detail.weekday.5": "الجمعة",
				"detail.weekday.6": "السبت",
				"detail.weekday.7": "الأحد",
				"detail.weekday.join": "، ",
				"tool.title.searchSessions": "البحث في الجلسات",
				"detail.status.running": "قيد التشغيل",
				"detail.status.idle": "خامل",
				"detail.status.inactive": "غير نشطة",
				"detail.status.failed": "فشل",
				"detail.status.completed": "مكتملة",
				"detail.status.deleted": "محذوفة",
				"detail.status.killed": "أُلغي",
				"detail.field.provider": "المزوّد",
				"detail.field.model": "النموذج",
				"detail.field.source": "المصدر",
				"detail.field.time": "الوقت",
				"detail.field.bestMatch": "الأكثر تطابقاً",
				"command.attachmentsUnsupported": "لا يقبل الأمر /{command} المرفقات؛ أزل المرفقات أولاً",
				"ask.reopen": "إجابة",
				"bash.running": "قيد التشغيل",
				"bash.failed": "فشل",
				"row.running": "قيد التشغيل",
				"row.failed": "فشل",
				"row.inspect": "فحص",
				"tool.title.edit": "تحرير",
				"error.sessionInUse": "هذه الجلسة قيد الاستخدام بالفعل، ربما بواسطة نسخة أخرى قيد التشغيل من DSH (مثل dsh web أو تطبيق سطح المكتب). أغلق نسخ DSH الأخرى قيد التشغيل وأعد المحاولة.",
				"terminal.signal": "إشارة {signal}",
				"terminal.exitCode": "رمز الخروج {code}",
				"terminal.noExitCode": "دون رمز خروج",
				"terminal.commandLine": "سطر الأوامر {n}",
				"terminal.running": "قيد التشغيل",
				"terminal.failed": "فشل",
				"terminal.done": "تم",
				"terminal.noOutput": "لا مخرجات",
				"terminal.collapseAria": "طيّ المخرجات",
				"terminal.expandAria": "توسيع {n} من أسطر المخرجات المتبقية",
				"terminal.expandRest": "… {n} أسطر إضافية"
			},
			"deliverables": {
				"presented.retry": "إعادة المحاولة",
				"presented.collapse": "طيّ",
				"presented.opening": "جارٍ الفتح…",
				"changes.collapse": "طيّ"
			},
			"documentHtml": {
				"copy": "نسخ",
				"copied": "تم النسخ"
			},
			"documentMarkdown": {
				"copy": "نسخ",
				"copied": "تم النسخ"
			},
			"job": {
				"section.live": "قيد التشغيل",
				"terminal.signal": "إشارة {signal}",
				"terminal.noExitCode": "دون رمز خروج",
				"terminal.commandLine": "سطر الأوامر {n}",
				"terminal.copy": "نسخ",
				"terminal.copied": "تم النسخ",
				"terminal.collapse": "طيّ",
				"terminal.collapseAria": "طيّ المخرجات"
			},
			"llm-pi-ai": {
				"nav": "النماذج",
				"deepSeekAccount": "حساب DeepSeek",
				"title": "النماذج",
				"intro": "أدخل مفاتيح API لاستخدام نماذج المزوّدين التالية.",
				"edit": "تحرير",
				"editProvider": "تعديل {provider}",
				"remove": "حذف",
				"removeProvider": "حذف {provider}",
				"deleteTitle": "حذف {provider}؟",
				"deleteDescription": "حذف {provider} يزيل إعداده. أي بيانات اعتماد يستخدمها تُدار في مكان آخر وستُحفظ.",
				"deleteDescriptionWithCredential": "حذف {provider} يزيل إعداده ومفتاح API المخزَّن.",
				"deleteConfirm": "حذف {provider}",
				"deleting": "جارٍ حذف {provider}…",
				"add": "إضافة مزوّد نموذج",
				"addMode": "طريقة الإضافة",
				"addCatalog": "مزوّد نماذج من طرف ثالث",
				"addCustom": "API لنموذج مخصص",
				"addCatalogHint": "اختر OpenAI أو Anthropic أو Kimi أو أي مزوّد آخر من الكتالوج المدمج وأدخل مفتاح API الخاص به.",
				"addCustomHint": "اربط خادماً وسيطاً أو خادماً مستضافاً ذاتياً أو أي نقطة نهاية أخرى متوافقة مع OpenAI أو Anthropic عبر عنوان URL الأساسي والبروتوكول والنماذج.",
				"addCatalogExhausted": "جميع مزوّدي الكتالوج مُهيَّؤون بالفعل.",
				"addCustomUnavailable": "لا يتوفر أي بروتوكول API يمكن إعلانه.",
				"provider": "المزوّد",
				"close": "إغلاق",
				"cancel": "إلغاء",
				"apply": "تطبيق",
				"applying": "جارٍ التطبيق…",
				"savedProvider": "تم حفظ {provider}.",
				"credentialConfigured": "مفتاح API مهيَّأ",
				"credentialMissing": "مفتاح API مفقود",
				"accountSignedIn": "تم تسجيل الدخول",
				"readOnly": "مستند الإعدادات للقراءة فقط في هذا التنصيب.",
				"loadFailed": "تعذّر تحميل دليل المزوّدين",
				"conflict": "غيّر شخص آخر هذه الإعدادات أثناء فتح البطاقة. أغلقها وأعد فتحها لتعديل القيم الحالية.",
				"retry": "إعادة المحاولة",
				"keyInput": "مفتاح API",
				"keyReveal": "إظهار السر",
				"keyHide": "إخفاء السر",
				"keyPlaceholder": "أدخل مفتاح API",
				"keyPlaceholderFallback": "اتركه فارغاً لاستخدام متغير البيئة للمصادقة ({hint})",
				"keyPlaceholderSaved": "اتركه فارغاً لاستخدام بيانات الاعتماد المحفوظة",
				"keyFallbackMissing": "لم يُعثر على متغير البيئة. أدخل مفتاح API، أو هيّئ {hint} في متغيرات بيئتك.",
				"keyFallbackDetected": "تم العثور على متغير البيئة. ({hint})",
				"keyFallbackDetectedHidden": "تم العثور على متغير البيئة.",
				"keyFallbackUnchecked": "لم يتم تأكيد حالة بيانات اعتماد البيئة.",
				"keyHelp": "تُستخدم بيانات الاعتماد المحفوظة أولاً. بدائل متغيرات البيئة المعروضة هنا بالترتيب: {env}. المصادر هي بيئة بدء التشغيل، ثم $cwd/.env، ثم $DSH_HOME/.env.",
				"authHelp": "تفاصيل المصادقة",
				"customized": "إعدادات مخصّصة",
				"baseUrl": "عنوان URL الأساسي",
				"baseUrlDefault": "لا توجد نقطة نهاية افتراضية",
				"baseUrlEnvironment": "تهيئة نقطة نهاية المزوّد: {env}",
				"baseUrlConfigured": "نقطة النهاية المُهيَّأة من المزوّد",
				"baseUrlPlaceholder": "{url}",
				"deepSeekBaseUrl": "https://api.deepseek.com/anthropic (الافتراضي هو استخدام DEEPSEEK_BASE_URL)",
				"deepSeekEndpointHint": "استخدم نقطة نهاية API متوافقة مع Anthropic Messages.",
				"models": "النماذج",
				"modelsInherited": "استخدام افتراضيات المحوّل",
				"modelsCustomized": "كتالوج نماذج مخصّص",
				"resetModels": "استعادة الافتراضيات",
				"model": "النموذج",
				"modelId": "معرّف النموذج",
				"modelName": "الاسم المعروض",
				"modelNamePlaceholder": "يُستخدم معرّف النموذج إن كان فارغًا",
				"contextWindow": "نافذة السياق",
				"contextWindowPlaceholder": "يُستخدم افتراضي المزوّد",
				"maxTokens": "الحد الأقصى لتوكنات الإخراج",
				"maxTokensPlaceholder": "يُستخدم افتراضي المزوّد",
				"modelAdvanced": "خيارات النموذج",
				"modelInputTypes": "أنواع الإدخال",
				"modelInputText": "نص",
				"modelInputImage": "صورة",
				"modelReasoning": "مستويات الاستدلال",
				"modelReasoningLevel": "المستوى",
				"modelReasoningValue": "قيمة API",
				"modelReasoningHelp": "حول مستويات الاستدلال",
				"modelReasoningHelpText": "تُرسَل قيمة API في حقل جهد الاستدلال في الطلب، مثل reasoning_effort في OpenAI. وهي تعتمد افتراضياً على اسم المستوى؛ وإذا حددت وثائق API الخاصة بمزوّد النموذج قيمة مختلفة فاتبعها. إيقاف يوقف الاستدلال ولا يحتاج إلى قيمة؛ وأي قيمة مكتوبة مسبقاً في التهيئة تبقى محفوظة وتُرسَل.",
				"modelReasoningNeedsLevel": "أضف مستوى واحداً على الأقل غير إيقاف، أو أوقف مستويات الاستدلال.",
				"modelReasoningValueRequired": "كل مستوى غير إيقاف يحتاج إلى قيمة API، ولا يمكن أن تكون أي قيمة فارغة.",
				"modelReasoningAdd": "إضافة مستوى",
				"modelReasoningRemove": "حذف مستوى",
				"modelReasoningOffValuePlaceholder": "يوقف الاستدلال",
				"addModel": "إضافة نموذج",
				"removeModel": "حذف نموذج",
				"modelsEmpty": "لن تظهر أي نماذج في المحدِّد. لا يزال بالإمكان إرسال معرّفات غير مدرجة مباشرة.",
				"keyBlank": "أدخل مفتاح API، أو اترك الحقل فارغًا للإبقاء على المخزَّن.",
				"keyBlankNew": "أدخل مفتاح API، أو اترك الحقل فارغًا إذا كان المزوّد يصادق بطريقة أخرى.",
				"keyIllegalCharacters": "صيغة مفتاح API غير صالحة. تحقّق منه.",
				"modelIdRequired": "معرّف النموذج مطلوب.",
				"modelIdDuplicate": "يجب أن يكون معرّف النموذج فريدًا.",
				"modelNameInvalid": "لا يمكن أن يكون الاسم المعروض فارغًا.",
				"modelContextInvalid": "يجب أن تكون نافذة السياق عددًا موجبًا، مثل 131072 أو 256K أو 1M.",
				"modelMaxTokensInvalid": "يجب أن تكون توكنات الإخراج القصوى عددًا موجبًا، مثل 8192 أو 64K أو 1M.",
				"advancedHint": "توجد حقول أخرى في cordis.patch.yml؛ حرّر ذلك القسم مباشرة.",
				"modelCapacityInvalid": "يجب أن تكون السعة رقمًا، مع لاحقة K أو M اختيارية.",
				"modelDuplicate": "يمكن أن يظهر كل معرّف نموذج مرة واحدة.",
				"fetchModels": "جلب النماذج المتاحة",
				"fetching": "جارٍ سؤال المزوّد…",
				"fetchNeedsBaseUrl": "أدخل عنوان URL الأساسي أولًا ثم اجلب.",
				"fetchEmpty": "لم يُدرج المزوّد أي نماذج. أضفها يدويًا.",
				"fetchTitle": "اختر النماذج المراد إضافتها",
				"fetchDescription": "هذه النماذج المتاحة لدى المزوّد. اختر ما تريد إضافته.",
				"fetchSearch": "البحث في النماذج",
				"fetchNoMatches": "لا نماذج مطابقة.",
				"fetchSelectAll": "تحديد الكل",
				"fetchDeselectAll": "إلغاء تحديد الكل",
				"fetchAdopt": "إضافة المحدّد",
				"customTag": "مخصص",
				"customRoute": "معرّف المزوّد",
				"customRouteHint": "معرّف بحروف صغيرة يبدأ بحرف، ويسمّي هذا المزوّد بشكل فريد في الطلبات واسم بيانات اعتماده.",
				"customRouteInvalid": "ابدأ بحرف صغير؛ ثم حروف صغيرة وأرقام وشرطات.",
				"customRouteTaken": "يوجد مزوّد يستخدم هذا المعرّف بالفعل.",
				"customDisplayName": "الاسم المعروض",
				"customApi": "بروتوكول API",
				"customApiUnset": "غير محدّد",
				"protocolOpenAiCompletions": "OpenAI Chat Completions",
				"protocolOpenAiResponses": "OpenAI Responses",
				"protocolAnthropicMessages": "Anthropic Messages",
				"customNeedsBaseUrl": "يحتاج المزوّد المخصّص إلى عنوان URL أساسي.",
				"customBaseUrlInvalid": "أدخل عنوان URL صالحاً بصيغة HTTP أو HTTPS.",
				"customNeedsModels": "يحتاج المزوّد المخصّص إلى نموذج واحد على الأقل.",
				"customBaseUrlPlaceholder": "https://gateway.example/v1",
				"customAnthropicBaseUrlPlaceholder": "https://gateway.example",
				"settingsPathUnresolvable": "مسار الإعدادات غير قابل للتحديد",
				"create": "إنشاء مزوّد",
				"creating": "جارٍ الإنشاء…",
				"welcomeTitle": "إشعار المعاينة",
				"welcomeBody": "لا يزال DeepSeek Harness 0.2 في مرحلة المعاينة، وتحتاج جوانب كثيرة إلى تحسين وصقل مستمرين. نرحّب بملاحظات واقتراحات جميع المطورين والمستخدمين. يستهدف تطبيق سطح المكتب الجديد الآن مجموعة واسعة من المستخدمين، ويمكن تمكين الميزات المتقدمة الخاصة بالمطورين من الإعدادات. من المتوقع أن تستمر ميزات منتج DeepSeek Harness وواجهات API للإضافات في التكرار والتطوير السريعين، وأن تستقر تدريجياً مع الوقت.\n\nنتطلع إلى استكشاف حدود الذكاء مع المستخدمين والمطورين حول العالم، بالاعتماد على بنية تحتية مفتوحة المصدر وقابلة لإعادة الاستخدام والتركيب. ندعو الجميع إلى تحويل أفكارهم إلى واقع باستخدام DeepSeek Harness والمشاركة في المجتمع لإثراء منظومة الإضافات.",
				"welcomeContinue": "متابعة",
				"welcomeError": "تعذّر حفظ الإقرار. حاول مجددًا.",
				"onboardingTitle": "أضف مفتاح API للبدء",
				"onboardingDescription": "هيّئ مزوّد DeepSeek الرسمي لبدء البناء.",
				"onboardingLater": "التهيئة لاحقًا",
				"onboardingSave": "حفظ ومتابعة",
				"onboardingSaving": "جارٍ الحفظ…",
				"keyRequired": "أدخل مفتاح API للمتابعة."
			},
			"model": {
				"provider.account": "حساب DeepSeek",
				"command.label": "النموذج",
				"command.description": "اختر النموذج لهذه المحادثة",
				"option.loadError": "تعذّر تحميل الكتالوج: {message}",
				"trigger.fallback": "اختر النموذج",
				"trigger.loading": "جارٍ تحميل النماذج…",
				"trigger.selectAria": "اختر النموذج",
				"trigger.aria": "اختر النموذج، الحالي {model}",
				"trigger.ariaEffort": "اختر النموذج، الحالي {model}، جهد الاستدلال {effort}",
				"menu.aria": "النموذج وجهد الاستدلال",
				"menu.model": "النموذج",
				"menu.effort": "الجهد",
				"effort.providerDefault": "الافتراضي",
				"status.loading": "جارٍ تحديث قائمة النماذج…",
				"error.action": "فشل إجراء النموذج: {message}",
				"error.sessionInUse": "هذه الجلسة قيد الاستخدام بالفعل، ربما بواسطة نسخة DSH أخرى قيد التشغيل (مثل dsh web أو تطبيق سطح المكتب). أغلق نسخ DSH الأخرى الجارية وحاول مجددًا.",
				"action.reload": "إعادة التحميل",
				"warning.groupLoad": "تعذّر تحميل {name}: {message}",
				"search.placeholder": "ابحث في النماذج…",
				"search.clear": "مسح البحث",
				"search.empty": "لا نماذج مطابقة.",
				"empty.models": "لا توجد نماذج متاحة.",
				"empty.efforts": "لا يوفّر هذا النموذج مستويات جهد استدلال."
			},
			"open-in-app": {
				"path.open": "فتح",
				"app.terminal": "الطرفية"
			},
			"permission.access": {
				"mode": "وضع الوصول، الحالي: {name}",
				"close": "إغلاق",
				"preset.readOnly": "للقراءة فقط",
				"preset.workspaceWrite": "الكتابة في مساحة العمل",
				"preset.fullAccess": "وصول كامل",
				"confirm.title": "تمكين الوصول الكامل؟",
				"confirm.description": "الوصول الكامل يقلّل خطوات التأكيد ويتيح مباشرة تنفيذ مزيد من الإجراءات، بما فيها العمليات الحساسة وتغيير الملفات أو الأوامر الخارجية. استخدمه فقط عندما تثق بالمهام اللاحقة.",
				"confirm.acknowledge": "أفهم المخاطر وأرغب في المتابعة",
				"confirm.cancel": "إلغاء",
				"confirm.enable": "تمكين الوصول الكامل",
				"auto.label": "مراجعة تلقائية",
				"auto.badge": "EXP",
				"auto.description": "يعمل دون صندوق رمل؛ تُجرى مراجعة تجريبية بواسطة النموذج نفسه قبل كل استدعاء أداة أصلي وكل استدعاء داخلي في PTC.",
				"auto.confirm.title": "تمكين المراجعة التلقائية (تجريبية)؟",
				"auto.confirm.description": "لا تستخدم المراجعة التلقائية صندوق رمل. قبل كل استدعاء أداة أصلي وكل استدعاء داخلي في PTC، تراجعها نفس النموذج المستخدم في الوكيل الحالي؛ والاستدعاءات التي ترفضها المراجعة توافق عليها أنت أو ترفضها. لا تزال هذه الميزة تجريبية، وقد تسمح أو ترفض عن طريق الخطأ، وتستهلك رموز token إضافية.",
				"auto.confirm.acknowledge": "أدرك هذه المخاطر وأرغب في المتابعة",
				"auto.confirm.enable": "تمكين المراجعة التلقائية"
			},
			"plan": {
				"chip.label": "الخطة",
				"preview.title": "الخطة",
				"preview.action": "فتح"
			},
			"pluginManager": {
				"panel": "الإضافات",
				"title": "الإضافات",
				"intro": "ثبّت الإضافات ومكّنها وهيئها",
				"infoLabel": "حول الإضافات",
				"infoDescription": "هيّئ الإضافات الرسمية وثبّت إضافات أخرى أو أدرها من هنا. اعرض قائمة الإضافات المدمجة وحالة وقت التشغيل في الإعدادات ← الإضافات المدمجة.",
				"loading": "جارٍ قراءة الإضافات…",
				"error": "تعذّرت قراءة جميع الإضافات، ربما بسبب مشكلة في الشبكة",
				"unavailable": "يعمل هذا النشر دون ملف تعريف قابل للإدارة، لذا لا يمكن تثبيت الإضافات أو تبديلها هنا.",
				"retry": "إعادة المحاولة",
				"refresh": "تحديث",
				"refreshError": "فشل التحديث. حاول مرة أخرى.",
				"empty": "لم تُثبَّت أي إضافة بعد.",
				"addPlugin": "إضافة جديدة",
				"chooseAddMethod": "اختر طريقة الإضافة",
				"installExisting": "تثبيت إضافة من جهة خارجية",
				"installExistingDescription": "يدعم حزم npm ومستودعات Git والمجلدات المحلية",
				"restartNotice": "أعد تشغيل DSH لتطبيق التغيير. {reason}",
				"restartReasonNoHmr": "يطبّق ملف التعريف هذا التغييرات عند بدء التشغيل فقط.",
				"restartReasonPackageMoved": "أصبحت حزمة مثبّتة تشير إلى مجلد آخر، أو أن التغيير يستبدل حزمة يوفرها تثبيت DSH. أزل الحزمة قبل تثبيتها من موقع آخر.",
				"restartReasonHostModule": "يمسّ التغيير وحدات حمّلها DSH نفسه.",
				"restartReasonUnmanagedPlugin": "يمسّ التغيير إضافة تعمل خارج قائمة الإضافات.",
				"restartReasonModuleComparison": "تعذّر على DSH مقارنة الإضافات المحمّلة بملفاتها.",
				"overriddenNotice": "تم حفظ {name}، لكن إعدادات ذات أولوية أعلى تتجاوزها، لذا فهي غير سارية",
				"bundlesTitle": "الإضافات المثبّتة",
				"basicTitle": "إعدادات الإضافات المدمجة",
				"extensionsTitle": "إضافات تجريبية",
				"moreTitle": "إضافات تجريبية",
				"moreAction": "المزيد",
				"tabsLabel": "طرق عرض الإضافات",
				"installedTab": "المثبّتة",
				"statusProblem": "مشكلة",
				"statusBeta": "تجريبية",
				"reasonLabel": "السبب",
				"metadataError": "خطأ في البيانات الوصفية للحزمة: {error}",
				"previewAlt": "معاينة ميزة {name}",
				"previewUnavailable": "تعذّر عرض معاينة الميزة",
				"versionTag": "الإصدار {version}",
				"partsLabel": "المكوّنات",
				"sourceTitle": "المصدر",
				"sourceSpec": "مصدر الكود",
				"sourceBuiltIn": "مدمج",
				"sourceVersion": "الإصدار الحالي",
				"partsEmpty": "لا تحتوي حزمة الإضافات هذه على أي مكوّنات.",
				"partsCountTotal": "الإجمالي {count}",
				"partsCountRunning": "{count} قيد التشغيل",
				"partsCountOff": "{count} معطّلة",
				"partOff": "معطّل",
				"partsCountFailed": "{count} فشل",
				"partsFilter": "تصفية المكوّنات",
				"partsFilterEmpty": "لا يوجد مكوّن مطابق.",
				"partToggle": "تمكين المكوّن {name}",
				"rowPhasePending": "في انتظار الاعتماديات",
				"rowPhaseLoading": "جارٍ التحميل",
				"rowPhaseActive": "قيد التشغيل",
				"rowPhaseFailed": "مشكلة",
				"rowPhaseUnloading": "جارٍ إلغاء التحميل",
				"enableToggle": "تمكين {name}",
				"openDetail": "عرض {name}",
				"backToList": "العودة إلى الإضافات",
				"crumbRoot": "الإضافات",
				"backToPackage": "العودة إلى {name}",
				"configureRow": "تهيئة {name}",
				"rowStateIdle": "غير قيد التشغيل",
				"uninstall": "إزالة",
				"uninstallLabel": "إزالة {name}",
				"installTitle": "تثبيت إضافة",
				"installDescription": "أدخل اسم حزمة الإضافة أو عنوان مستودع GitHub أو مسار مجلد محلي.",
				"installSpecLabel": "اسم الحزمة أو العنوان",
				"installSpecPlaceholder": "مثال: dsh-plugin-whale-pet",
				"installGuideToggle": "دليل التثبيت والأمثلة",
				"installGuideHide": "إخفاء الدليل",
				"installGuideIdTitle": "أدخل اسم حزمة npm للإضافة",
				"installGuideIdExample": "dsh-plugin-whale-pet",
				"installGuideIdHint": "اسم حزمة الإضافة هو اسم حزمة npm (مثل dsh-xxx أو @author/plugin): الجزء الذي يلي dsh plugin add أو pnpm add في أمر التثبيت المذكور في README الإضافة المجتمعية.",
				"installGuideExampleLabel": "مثال: ",
				"installGitTemplateHint": "استبدل هذا بعنوان مستودع Git الفعلي.",
				"installPathTemplateHint": "استبدل هذا بالمسار الفعلي لمجلد الإضافة المحلي.",
				"installGuideFill": "استخدام المثال",
				"installGuideFillAria": "استخدام المثال {example}",
				"installGuideSafety": "ثبّت الإضافات التي تثق بها فقط: فهي تعمل بأذوناتك وقد تلحق الضرر بـ DeepSeek Harness أو تسرّب بياناتك.",
				"installUpgradeNotice": "تقدم الإضافات الرسمية عند الطلب خيار التحديث عندما يختلف إصدارها عن DSH. لتحديث الإضافات الأخرى، أزلها ثم أعد تثبيتها.",
				"registryToggle": "السجل",
				"registryLegend": "سجل npm الذي تُنزَّل منه الإضافة",
				"registryDefault": "السجل الافتراضي",
				"registryOfficial": "سجل npm الرسمي",
				"registryNpmmirror": "مرآة الصين القارية",
				"registryCustom": "عنوان مخصص",
				"registryCustomPlaceholder": "https://npm.example.com/",
				"registryCustomHint": "أدخل عنوان سجل npm داخلي أو خاص يبدأ بـ http:// أو https://. إذا كان يتطلب تسجيل دخول، فخزّن بيانات الاعتماد في ~/.npmrc على هذا الجهاز.",
				"registryCustomInvalid": "أدخل عنواناً يبدأ بـ http:// أو https://",
				"registryListSeparator": "، ",
				"installRun": "تثبيت",
				"installChecking": "جارٍ التحقق…",
				"installConfirmedTitle": "تثبيت الإضافة",
				"installConfirmedRefused": "لا يمكن تثبيت هذه الإضافة",
				"installProblemInvalid": "هذا ليس اسم حزمة أو عنواناً قابلاً للتثبيت: {reason}",
				"installProblemInstalled": "هذه الإضافة مثبّتة بالفعل. لترقيتها، أزلها ثم ثبّتها مرة أخرى",
				"installProblemShipped": "تأتي هذه الإضافة مع DSH؛ ترقية DSH تحدّثها",
				"installProblemNotFound": "لم يُعثر على إضافة بهذا الاسم",
				"installProblemNotPackage": "المسار غير موجود أو ليس حزمة إضافة صالحة",
				"installProblemNotBundle": "لا تعلن هذه الحزمة عن bundle، لذا لا يمكن تثبيتها كإضافة: {reason}",
				"installProblemNetwork": "تعذّر الوصول إلى سجل الإضافات؛ تحقق من الشبكة وحاول مرة أخرى",
				"installProblemNetworkAll": "تعذّر الوصول إلى أي سجل (جُرّب: {registries})؛ تحقق من الشبكة أو إعدادات الوسيط، أو غيّر السجل",
				"installProblemUnknown": "تعذّر البحث عن الإضافة: {reason}",
				"installingTitle": "جارٍ تثبيت الإضافة…",
				"installedTitle": "مثبّتة",
				"statusNotInstalled": "غير مثبّتة",
				"statusMissingFiles": "الحزمة غير متاحة",
				"statusUpdateAvailable": "يتوفر تحديث",
				"sourceNotInstalled": "غير مثبّتة",
				"sourceTargetSpec": "المصدر لهذا DSH",
				"sourceTargetVersion": "الإصدار لهذا DSH",
				"update": "تحديث",
				"updateLabel": "تحديث {name}",
				"installFailedTitle": "تعذّر تثبيت الإضافة",
				"installGithubFailedTitle": "تعذّر الوصول إلى GitHub",
				"installGithubTimeoutTitle": "انتهت مهلة الاتصال بـ GitHub",
				"installGithubFailedDescription": "جرّب مصدر تثبيت آخر.",
				"installUseGithubMirror": "استخدام مرآة الصين القارية",
				"installTryAnotherWay": "جرّب طريقة أخرى",
				"installPackageLabel": "اسم حزمة الإضافة",
				"installEdit": "تحرير",
				"installEditAria": "العودة إلى التحرير",
				"installCancelAndEdit": "إلغاء التثبيت والعودة إلى التحرير",
				"installApplyingCancellationError": "لم يُتأكَّد الإلغاء. يجري تطبيق التثبيت؛ انتظر نتيجته. {reason}",
				"installReconcile": "التحقق من حالة التثبيت",
				"installUnknownTitle": "نتيجة التثبيت غير متاحة",
				"installUnknownDescription": "لا يوجد لدى المضيف تثبيت نشط بمعرّف الطلب هذا. تحقق من قائمة الإضافات قبل المحاولة مجدداً.",
				"installResultUnconfirmed": "لم تُستلم نتيجة التثبيت. تحقق من حالة التثبيت. {reason}",
				"installAwaitingAcceptance": "في انتظار قبول المضيف للتثبيت. ستُعاد محاولة الإلغاء تلقائياً بعد التأكيد.",
				"installBackgroundUnknown": "نتيجة التثبيت غير متاحة. تحقق من قائمة الإضافات.",
				"installCancel": "إلغاء التثبيت",
				"installCloseCancels": "إلغاء التثبيت والإغلاق",
				"installViewTask": "عرض التثبيت",
				"installUnconfirmedTitle": "حالة التثبيت غير مؤكدة",
				"installBackgroundDone": "انتهى التثبيت. اعرض تفاصيل التثبيت.",
				"installBackgroundFailed": "فشل التثبيت. اعرض تفاصيل التثبيت.",
				"installBackgroundUnconfirmed": "حالة التثبيت غير مؤكدة. اعرض التثبيت للاطلاع على التفاصيل.",
				"installBackgroundApplying": "يجري تطبيق التثبيت ولا يمكن إلغاؤه. اعرض تقدم التثبيت.",
				"installStarting": "جارٍ تجهيز التثبيت…",
				"installCancelling": "جارٍ إيقاف التثبيت…",
				"installApplying": "جارٍ تطبيق الإعدادات، يرجى الانتظار…",
				"installCancelledShort": "أُلغي",
				"installCancelled": "أُلغي التثبيت؛ لم يتم تمكين الإضافة، وقد تبقى الملفات المنزّلة",
				"installCancelUnconfirmed": "لم يُتأكَّد إيقاف التثبيت. أعد محاولة الإلغاء أو انتظر نتيجة التثبيت. {reason}",
				"installEnableNow": "تمكين الآن",
				"installDetailsShow": "إظهار تفاصيل التثبيت",
				"installDetailsHide": "إخفاء تفاصيل التثبيت",
				"installVersion": "الإصدار {version}",
				"installSubjectPath": "مجلد محلي",
				"installSubjectGit": "مستودع Git",
				"installSubjectTarball": "أرشيف tarball",
				"installLocation": "يُثبَّت في {dir}",
				"installRetry": "إعادة المحاولة",
				"installChangeRegistry": "تغيير السجل",
				"installAttempt": "تعذّر على {previous} تقديم الحزمة؛ جارٍ إعادة المحاولة عبر {registry} (السجل {index} من {total})",
				"installAttemptBadge": "المحاولة {index} · {registry}",
				"installFailureNetwork": "فشل الاتصال بالشبكة",
				"installFailureNetworkAll": "تعذّر الوصول إلى أي سجل (جُرّب: {registries}). تحقق من الشبكة أو إعدادات الوسيط، أو غيّر السجل وأعد المحاولة.",
				"installFailureNetworkHost": "تعذّر الوصول إلى {host}. عنوان GitHub أو رابط .tgz لا يُجلب عبر السجل: يجب أن يصل إليه هذا الجهاز مباشرة أو عبر وسيط. إذا كانت الإضافة منشورة أيضاً على npm، فأدخل اسم حزمتها بدلاً من ذلك.",
				"installFailureNotFound": "لم يُعثر على إضافة بهذا الاسم",
				"installFailureNoMatchingVersion": "لا يوجد إصدار يطابق الطلب",
				"installFailureDiskFull": "القرص ممتلئ؛ توقف التثبيت",
				"installFailurePermission": "لا يوجد إذن كتابة؛ لا يمكن تثبيت الإضافة",
				"installFailureBuildBlocked": "تحتاج سكربتات تثبيت إحدى الاعتماديات إلى إذنك قبل متابعة التثبيت",
				"installFailureBuildBlockedManual": "منع pnpm سكربتات التثبيت؛ اسمح بها ضمن allowBuilds في pnpm-workspace.yaml ثم أعد المحاولة",
				"installFailureIntegrity": "لم تجتز الحزمة المنزّلة فحص السلامة",
				"installFailureTimeout": "انتهت مهلة التثبيت",
				"installFailurePnpmMissing": "لم يُعثر على pnpm، لذا لا يمكن تثبيت أي شيء",
				"installFailureGeneric": "حدث خطأ أثناء التثبيت؛ توضح التفاصيل سببه",
				"terminalCommandLine": "سطر الأوامر {n}",
				"terminalRunning": "قيد التشغيل",
				"terminalFailed": "فشل",
				"terminalDone": "تم",
				"terminalCopy": "نسخ",
				"terminalCopied": "تم النسخ",
				"terminalNoOutput": "لا مخرجات",
				"terminalCollapseAria": "طيّ المخرجات",
				"terminalCollapse": "طيّ",
				"terminalExpandAria": "توسيع {n} من أسطر المخرجات المتبقية",
				"terminalExpand": "… {n} أسطر إضافية",
				"terminalExitCode": "رمز الخروج {code}",
				"terminalSignal": "إشارة {signal}",
				"terminalNoExitCode": "دون رمز خروج",
				"installDoneNothing": "انتهى التثبيت دون أي اعتمادية جديدة.",
				"installDoneRestart": "تم التثبيت؛ أعد تشغيل DSH لتحميله. {reason}",
				"installDoneApproved": "تم السماح بسكربتات التثبيت للحزم: {names}",
				"installDoneOtherVersion": "بموجب سياسة أمان سلسلة التوريد في pnpm (minimumReleaseAge)، لا تُثبَّت تلقائياً الإصدارات التي مضى على نشرها أقل من المدة المطلوبة، لذا استخدم هذا التثبيت {installed} بدلاً من أحدث إصدار {version}. لم يُكمل الإصدار المنشور حديثاً مدة الانتظار هذه وقد يحتوي على كود خبيث أو عيوب لم تُكتشف بعد. إذا كنت تحتاج إلى {version}، فأزل الإصدار الحالي ثم ثبّت {exact} لطلب ذلك الإصدار.",
				"installApprovalTitle": "سكربتات التثبيت تحتاج إلى إذن",
				"installApprovalDescription": "تحتوي هذه الحزم على سكربتات تثبيت لم يشغّلها pnpm.",
				"installApprovalConsequence": "بعد السماح، تُشغَّل السكربتات هنا بأذوناتك، ويُحفظ الإذن في ملف التعريف هذا.",
				"installApprovalCaution": "اسمح فقط بالحزم التي تثق بها.",
				"installApproveAndRetry": "السماح بهذه السكربتات وإعادة المحاولة",
				"installClose": "تم",
				"close": "إغلاق",
				"cancel": "إلغاء",
				"confirmUninstallTitle": "إزالة {name}؟",
				"confirmUninstallDescription": "ستزول الوظائف التي توفرها بمجرد إزالتها.",
				"confirmUninstall": "إزالة",
				"failedEnable": "تعذّر التمكين: {reason}",
				"failedDisable": "تعذّر التعطيل: {reason}",
				"failedUninstall": "تعذّرت الإزالة: {reason}",
				"failedRowEnable": "تعذّر تمكين المكوّن: {reason}",
				"failedRowDisable": "تعذّر تعطيل المكوّن: {reason}",
				"reasonManagementRequired": "تحتاجه إدارة الإضافات؛ فلا يمكن تعطيله أو إزالته.",
				"reasonUnaddressable": "لا يمكن لتصحيح ملف التعريف استهداف هذا العنصر بشكل فريد.",
				"reasonUnknownPlugin": "لا توجد إضافة بهذا الاسم.",
				"reasonInvalidSpec": "أدخل اسم حزمة أو عنواناً صالحاً.",
				"reasonAlreadyInstalled": "هذه الحزمة مثبّتة بالفعل؛ أزلها قبل تثبيت إصدار آخر.",
				"reasonAmbiguousInstall": "يتعذّر تحديد أي حزمة ثُبّتت من خلال تغيير الاعتماديات.",
				"reasonNotBundle": "لا تعلن هذه الحزمة عن bundle، لذا لا يمكن إدارتها كإضافة.",
				"reasonNotRemovable": "هذه الحزمة ليست مملوكة لملف التعريف، أو أن إدارة الإضافات تحتاجها.",
				"reasonStopProfile": "يعمل ملف التعريف هذا دون HMR؛ أوقفه وأزل الحزمة باستخدام dsh plugin.",
				"reasonBundleInUse": "لا تزال إعدادات أخرى تستخدم مكوّنات bundle هذه؛ عطّلها أولاً.",
				"reasonStaleApproval": "تغيّرت موافقات السكربتات المعلّقة؛ أعد التثبيت لتحديثها.",
				"reasonIncompatibleVersion": "{plugin} غير متوافقة مع DSH {runtime} (تتطلب {requirements})؛ تشغيلها قد يسبب أعطالاً أو فقدان بيانات.",
				"reasonIncompatibleVersionUnnamed": "هذه الإضافة غير متوافقة مع إصدار DSH قيد التشغيل؛ تشغيلها قد يسبب أعطالاً أو فقدان بيانات.",
				"reasonIncompatibleInstall": "ثبّت إصداراً من الإضافة متوافقاً مع DSH هذا.",
				"reasonIncompatibleInstalled": "أزلها وثبّت إصداراً متوافقاً مع DSH هذا.",
				"reasonOperationError": "أبلغ المضيف عن خطأ."
			},
			"pluginMarket": {
				"title": "استكشاف",
				"refresh": "تحديث",
				"loading": "جارٍ قراءة الفهرس",
				"retry": "إعادة المحاولة",
				"close": "إغلاق",
				"cancel": "إلغاء",
				"emptyTitle": "لا توجد أسواق إضافات بعد",
				"emptyDescription": "أضف فهرس سوق إضافات لتصفح إضافاته وتثبيتها من هنا.",
				"addFirstSource": "إضافة مصدر فهرس",
				"sourcesFailed": "تعذّرت قراءة مصادر الفهرس.",
				"manageSources": "إدارة مصادر الفهرس…",
				"marketMenu": "تبديل سوق الإضافات، السوق الحالي {market}",
				"sourcesTitle": "مصادر الفهرس",
				"sourcesDescription": "يُنشر سوق الإضافات على شكل عنوان URL لملف فهرس واحد. تتصفح شاشة استكشاف الفهارس المدرجة هنا.",
				"sourcesLabel": "مصادر الفهرس المضافة",
				"sourceUrl": "عنوان URL للفهرس",
				"sourcePlaceholder": "https://example.com/index.json",
				"addSource": "إضافة",
				"removeSource": "إزالة",
				"removeSourceNamed": "إزالة {url}",
				"sourcesTrust": "تأتي الفهارس من أطراف ثالثة. أضف فقط المصادر التي تثق بها: فإضافاتها تعمل بأذوناتك بمجرد تثبيتها.",
				"sourceInvalid": "استخدم عنواناً من نوع http أو https دون اسم مستخدم أو كلمة مرور أو جزء #.",
				"sourceDuplicate": "مصدر الفهرس هذا مضاف بالفعل.",
				"sourceUnavailable": "لا يمكن حفظ مصادر الفهرس هنا.",
				"sourceFailed": "تعذّر حفظ مصادر الفهرس.",
				"readFailed": "تعذّرت قراءة هذا الفهرس.",
				"readInvalid": "هذا الفهرس ليس بصيغة صالحة.",
				"readChanged": "تغيّر هذا الفهرس أثناء التحميل.",
				"search": "البحث في الإضافات",
				"filter": "الوسوم",
				"filterCount": "الوسوم · {count}",
				"sortBy": "الترتيب: {sort}",
				"sortRelevance": "الأكثر تطابقاً",
				"sortDefault": "الترتيب الافتراضي",
				"sortPublished": "تاريخ النشر",
				"switchToAscending": "ترتيب تصاعدي",
				"switchToDescending": "ترتيب تنازلي",
				"categoriesLabel": "الفئات",
				"allCategories": "الكل",
				"emptyIndex": "لا يسرد هذا الفهرس أي إضافات.",
				"noMatches": "لا توجد إضافات مطابقة.",
				"showMore": "عرض المزيد",
				"entryMeta": "{version} · {date}",
				"entryMetaAuthor": "{version} · {author} · {date}",
				"openEntry": "عرض {name}",
				"install": "تثبيت",
				"installTitle": "تثبيت {name}",
				"installVersionTitle": "تثبيت {name} {version}",
				"openInstalled": "عرض {name} في المثبّتة",
				"statusInstalled": "مثبّتة",
				"statusUpdate": "يتوفر تحديث",
				"statusProvided": "مقدَّمة من DSH",
				"incompatible": "هذا الإصدار غير متوافق مع DSH {runtime} قيد التشغيل؛ يتطلب DSH {range}.",
				"noCompatibleVersion": "لا يوجد إصدار متوافق مع DSH {runtime}",
				"exempted": "هذا الإصدار غير متوافق مع DSH قيد التشغيل، لكنك ضبطت له إعفاءً من التوافق.",
				"backToList": "استكشاف",
				"factSource": "المصدر",
				"factPackage": "الحزمة",
				"factRegistry": "السجل",
				"factRepository": "المستودع",
				"factCommit": "الإيداع",
				"factDirectory": "المجلد",
				"factPublished": "تاريخ النشر",
				"factAuthor": "المؤلف",
				"factHomepage": "الصفحة الرئيسية",
				"factSourceCode": "الكود المصدري",
				"factCategory": "الفئة",
				"factLabels": "الوسوم",
				"factMarket": "سوق الإضافات",
				"versionsTitle": "الإصدارات",
				"versionsLabel": "إصدارات {name}",
				"versionDefault": "موصى به",
				"versionInstalled": "مثبّت",
				"versionIncompatible": "غير متوافق",
				"versionExempted": "معفى",
				"versionPrerelease": "إصدار تمهيدي",
				"confirmTitle": "تثبيت {name}؟",
				"installTrust": "تعمل الإضافات على هذا الجهاز بأذوناتك. تأكد من ثقتك بمصدر هذه الإضافة."
			},
			"question": {
				"error.incomplete": "أكمل هذا السؤال أولًا.",
				"error.unanswered": "اختر خيارًا أو أدخل إجابة مخصّصة.",
				"error.unavailable": "لا يمكن الإرسال الآن؛ حاول بعد لحظات.",
				"error.resubmit": "لم تصل الإجابة قبل استئناف العمل؛ أرسلها مجددًا.",
				"status.sent": "أُرسل الرد؛ تعذّر إغلاق اللوحة.",
				"wait.takeTime": "خذ وقتك",
				"wait.countdown": "المتابعة خلال {seconds} ث",
				"wait.paused": "متوقف مؤقتًا · تبقى {seconds} ث",
				"wait.held": "في الانتظار حتى تجيب",
				"wait.continued": "استُئنف العمل — لا يزال بإمكانك الإجابة",
				"review.status": "تمت الإجابة",
				"review.skipped": "تم تخطي هذا السؤال.",
				"reply.label": "الرد على أسئلة سابقة معلّقة",
				"reply.open": "فتح تفاصيل السؤال",
				"reply.close": "إغلاق تفاصيل السؤال",
				"reply.answerLabel": "الإجابة: ",
				"reply.skipped": "تم التخطي",
				"nav.prev": "السؤال السابق",
				"nav.next": "السؤال التالي",
				"nav.minimize": "طيّ بطاقة السؤال",
				"nav.maximize": "توسيع بطاقة السؤال",
				"nav.cancel": "تجاهل كل الأسئلة",
				"nav.close": "إغلاق اللوحة — أعد فتحها من استدعاء الأداة",
				"option.recommended": "موصى به",
				"custom.placeholder": "اكتب إجابتك",
				"action.skip": "تخطٍّ",
				"action.next": "التالي",
				"plan.header": "مراجعة الخطة",
				"plan.approve": "موافقة",
				"plan.decline": "رفض",
				"plan.discuss": "طلب تعديلات"
			},
			"reference": {
				"section.subagents": "الوكلاء الفرعيون",
				"section.sessions": "الجلسات",
				"fileOpen.close": "إغلاق",
				"fileOpen.retry": "إعادة المحاولة",
				"time.now": "الآن",
				"time.minutes": "{n} د",
				"time.hours": "{n} س",
				"time.days": "{n} ي",
				"time.months": "{n} ش",
				"time.years": "{n} سنة"
			},
			"schedule.catalog": {
				"trigger.label": "التذكيرات",
				"list.loading": "جارٍ تحميل التذكيرات…",
				"list.error": "تعذّر تحميل التذكيرات.",
				"list.retry": "إعادة المحاولة",
				"delete.action": "حذف",
				"delete.pending": "جارٍ الحذف…",
				"delete.label": "حذف التذكير: {title}",
				"list.open": "فتح تفاصيل التذكير: {title}",
				"trigger.one": "{count} تذكير",
				"trigger.other": "{count} من التذكيرات",
				"list.aria": "التذكيرات النشطة",
				"list.nextRun": "التشغيل التالي",
				"frequency.once": "مرة واحدة",
				"frequency.every": "كل {value} {unit}",
				"mark.aria": "{count} من المهام المجدولة",
				"hover.more": "{count} أخرى",
				"time.locale": "en",
				"time.utcPrefix": "UTC",
				"frequency.daily": "يوميًا في {time} ({timeZone})",
				"frequency.dailyLocal": "يوميًا في {time}",
				"frequency.weekly": "أسبوعيًا يوم {weekdays} في {time} ({timeZone})",
				"frequency.weeklyLocal": "أسبوعيًا يوم {weekdays} في {time}",
				"frequency.cron": "كرون {expression} ({timeZone})",
				"frequency.cronLocal": "كرون {expression}",
				"frequency.cronRule": "{rule} ({timeZone})",
				"cron.list.join": "، ",
				"cron.weekday.name": "{weekday}",
				"cron.weekday.range": "{from}–{to}",
				"cron.months": " في {months}",
				"cron.day.every": "كل يوم{months}",
				"cron.day.weekdays": "{weekdays}{months}",
				"cron.day.monthDays": "اليوم {days} من كل شهر{months}",
				"cron.day.both": "اليوم {days} من كل شهر أو {weekdays}{months}",
				"cron.day.bothStarred": "اليوم {days} من كل شهر و{weekdays}{months}",
				"cron.hours.range": "{from}–{to}",
				"cron.hours.list": "{hours}",
				"cron.time.everyMinute": "كل دقيقة",
				"cron.time.everyMinutes": "كل {step} دقائق",
				"cron.time.joinedEveryMinute": "كل دقيقة",
				"cron.time.joinedEveryMinutes": "كل {step} دقائق",
				"cron.time.everyHour": "كل ساعة",
				"cron.time.joinedEveryHour": "كل ساعة",
				"cron.time.everyNHours": "كل {count} ساعات",
				"cron.time.joinedEveryNHours": "كل {count} ساعات",
				"cron.time.hourlyAt": "كل ساعة عند الدقيقة {minutes}",
				"cron.time.joinedHourlyAt": "كل ساعة عند الدقيقة {minutes}",
				"cron.time.hoursEveryMinute": "كل دقيقة خلال الساعات {hours}",
				"cron.time.hoursEveryMinutes": "كل {step} دقائق خلال الساعات {hours}",
				"cron.time.at": "في {times}",
				"cron.time.hoursAt": "عند الدقيقة {minutes} من الساعات {hours}",
				"frequency.weekday.join": "، ",
				"frequency.weekday.1": "الاثنين",
				"frequency.weekday.2": "الثلاثاء",
				"frequency.weekday.3": "الأربعاء",
				"frequency.weekday.4": "الخميس",
				"frequency.weekday.5": "الجمعة",
				"frequency.weekday.6": "السبت",
				"frequency.weekday.7": "الأحد",
				"unit.day.one": "يوم",
				"unit.day.other": "أيام",
				"unit.hour.one": "ساعة",
				"unit.hour.other": "ساعات",
				"unit.minute.one": "دقيقة",
				"unit.minute.other": "دقائق",
				"unit.second.one": "ثانية",
				"unit.second.other": "ثوانٍ",
				"relative.now": "مستحقة الآن",
				"relative.future": "خلال {value} {unit}",
				"relative.overdue": "متأخرة {value} {unit}",
				"panel": "المهام الآلية",
				"title": "المهام الآلية",
				"new.action": "جديد",
				"list.label": "قائمة المهام",
				"list.nextPrefix": "وقت الجدولة التالي: ",
				"list.empty": "لا مهام بعد. تظهر هنا المهام التي تُنشأ في جلساتك.",
				"list.emptyInactive": "لا مهام آلية غير نشطة",
				"list.noMatches": "لا مهام مطابقة",
				"search.label": "البحث في المهام",
				"search.placeholder": "ابحث في المهام الآلية",
				"search.clear": "مسح البحث",
				"empty.action": "مهمة آلية جديدة",
				"statusFilter.label": "حالة المهمة",
				"statusFilter.all": "الكل",
				"status.active": "مفعّلة",
				"status.inactive": "غير نشطة",
				"detail.label": "تفاصيل المهمة",
				"detail.close": "إغلاق التفاصيل",
				"detail.more": "إجراءات المهمة الآلية",
				"detail.nextRun": "التشغيل التالي",
				"detail.tabs": "طرق عرض تفاصيل المهمة",
				"detail.rule": "القواعد",
				"detail.records": "السجلات",
				"delivery.empty": "لا سجل تسليم متاح",
				"delivery.loading": "جارٍ تحميل سجلات التسليم…",
				"delivery.error": "تعذّر تحميل سجلات التسليم.",
				"delivery.notFound": "لم تعد هذه المهمة متاحة.",
				"delivery.cursorError": "تم تحديث السجلات.",
				"delivery.retry": "إعادة المحاولة",
				"delivery.refresh": "تحديث",
				"delivery.loadMore": "تحميل المزيد",
				"delivery.expand": "توسيع",
				"delivery.collapse": "طيّ",
				"delivery.pruned": "تم مسح سجلات تسليم أقدم",
				"delivery.retention": "قواعد الاحتفاظ",
				"delivery.retentionBounds": "تحتفظ كل مهمة بما يصل إلى {records} من سجلات التسليم خلال آخر {days} يومًا.",
				"delivery.retentionExplanation": "عند حفظ سجل جديد، تُمسح السجلات الأقدم خارج هذه الحدود تلقائيًا. مسح السجلات لا يوقف المهمة.",
				"detail.name": "اسم المهمة الآلية",
				"detail.instruction": "تعليمات المهمة الآلية",
				"detail.status": "الحالة",
				"detail.next": "وقت الجدولة التالي",
				"detail.frequency": "التكرار",
				"detail.id": "معرّف المهمة",
				"detail.session": "الجلسة المرتبطة",
				"detail.openSession": "الجلسة المرتبطة: فتح الجلسة الأصلية",
				"detail.openSessionTitle": "الجلسة المرتبطة {title}: فتح الجلسة الأصلية",
				"detail.sessionLoading": "جارٍ تحميل معلومات الجلسة الأصلية.",
				"detail.sessionArchived": "الجلسة الأصلية مؤرشفة.",
				"detail.sessionUnavailable": "الجلسة الأصلية غير متاحة.",
				"detail.missing": "المهمة غير متاحة. ربما حُذفت.",
				"delivery.label": "سجل التسليم المحفوظ",
				"timing.date": "التاريخ",
				"timing.time": "الوقت",
				"timing.hour": "الساعة",
				"timing.minute": "الدقيقة",
				"timing.second": "الثانية",
				"timing.prevMonth": "الشهر السابق",
				"timing.nextMonth": "الشهر التالي",
				"timing.zone": "المنطقة الزمنية",
				"timing.zoneSearch": "ابحث حسب إزاحة UTC أو معرّف IANA أو المدينة",
				"timing.zoneNoResults": "لا مناطق زمنية مطابقة",
				"timing.interval": "التكرار كل",
				"timing.intervalIncrease": "زيادة الفاصل",
				"timing.intervalDecrease": "إنقاص الفاصل",
				"timing.unit.hour": "ساعات",
				"timing.unit.minute": "دقائق",
				"timing.unit.second": "ثوانٍ",
				"timing.intervalHint.hour": "ساعة واحدة على الأقل. يُحسب الفاصل من إنشاء المهمة أو آخر تغيير للقاعدة ولا يعتمد على المناطق الزمنية.",
				"timing.intervalHint.minute": "دقيقة واحدة على الأقل. يُحسب الفاصل من إنشاء المهمة أو آخر تغيير للقاعدة ولا يعتمد على المناطق الزمنية.",
				"timing.intervalHint.second": "60 ثانية على الأقل. يُحسب الفاصل من إنشاء المهمة أو آخر تغيير للقاعدة ولا يعتمد على المناطق الزمنية.",
				"timing.zoneNoStored": "المهمة أحادية التنفيذ تحفظ لحظة الهدف فقط، لا المنطقة الزمنية. يُفسَّر التاريخ والوقت بالمنطقة الزمنية المحددة.",
				"timing.inactive": "المهام غير النشطة للقراءة فقط. لا يمكن تعديل توقيتها.",
				"timing.conflict": "تغيّرت هذه المهمة أثناء التعديل. تم الاحتفاظ بمسودتك. ",
				"timing.notFound": "لم تعد هذه المهمة متاحة. تم الاحتفاظ بمسودتك؛ ألغِ لإغلاق المحرر.",
				"timing.subagentSession": "هذه الجلسة تابعة لوكيل فرعي، والوكلاء الفرعيون لا يتلقون التذكيرات المسلّمة أبدًا.",
				"timing.invalid": "أدخل تاريخًا ووقتًا صالحين، أو تحقق من حقول التوقيت.",
				"timing.invalidZone": "أدخل منطقة زمنية IANA صالحة، مثل Asia/Shanghai.",
				"timing.notFuture": "اختر تاريخًا ووقتًا في المستقبل.",
				"timing.invalidInterval": "أدخل فاصلًا لا يقل عن دقيقة واحدة.",
				"timing.invalidInterval.hour": "أدخل فاصلًا لا يقل عن ساعة واحدة.",
				"timing.invalidInterval.minute": "أدخل فاصلًا لا يقل عن دقيقة واحدة.",
				"timing.invalidInterval.second": "أدخل فاصلًا لا يقل عن 60 ثانية.",
				"timing.error": "تعذّر تأكيد تحديث التوقيت. تم الاحتفاظ بمسودتك. تحقق من المهمة قبل إعادة المحاولة.",
				"rule.title": "وقت التشغيل",
				"rule.repeat": "التكرار",
				"rule.weekday": "يوم الأسبوع",
				"rule.weekdayOption": "يوم الأسبوع {weekday}",
				"rule.unsaved": "تغييرات غير محفوظة",
				"rule.save": "حفظ التغييرات",
				"rule.saving": "جارٍ الحفظ…",
				"rule.cancel": "إلغاء",
				"rule.invalidTitle": "أدخل اسم مهمة لا يتجاوز 120 حرفًا.",
				"rule.invalidPrompt": "أدخل تعليمات المهمة.",
				"rule.once": "مرة واحدة",
				"rule.everyMinutes": "كل N دقائق",
				"rule.everyHours": "كل N ساعات",
				"rule.everySeconds": "كل N ثوانٍ",
				"rule.daily": "كل يوم",
				"rule.weekdays": "من الاثنين إلى الجمعة",
				"rule.weekly": "أسبوعيًا",
				"rule.cron": "مخصص",
				"rule.cronLabel": "تعبير Cron",
				"rule.cronInvalid": "أدخل تعبير cron من خمسة حقول، مثل 0 9 * * 1-5.",
				"cronForm.frequency": "التكرار",
				"cronForm.monthly": "شهريًا",
				"cronForm.weekly": "أسبوعيًا",
				"cronForm.daily": "كل يوم",
				"cronForm.dates": "في تواريخ محددة",
				"cronForm.dateOption": "اليوم {day}",
				"cronForm.atMinute": "عند الدقيقة",
				"cronForm.minuteIncrease": "زيادة الدقيقة",
				"cronForm.minuteDecrease": "إنقاص الدقيقة",
				"rule.zone.system": " (النظام)",
				"rule.error.conflict": "تغيّرت هذه المهمة قبل حفظ التحديث. يعرض الصف القاعدة المحفوظة؛ حاول مجددًا.",
				"rule.error.notFound": "لم تعد هذه المهمة متاحة.",
				"rule.error.unknown": "تعذّر تأكيد تحديث القاعدة. يعرض الصف القاعدة المحفوظة.",
				"delete.title": "حذف هذه المهمة؟",
				"delete.description": "يوقف هذا تشغيل المهمة ويحذفها مع سجلات التسليم المحفوظة. ",
				"delete.confirm": "تأكيد الحذف",
				"delete.cancel": "إلغاء",
				"delete.close": "إغلاق تأكيد الحذف",
				"toast.deleted": "تم حذف المهمة.",
				"toast.deleteFailed": "تعذّر حذف المهمة.",
				"card.open": "فتح",
				"card.openLabel": "فتح تفاصيل المهمة: {title}",
				"card.deleted": "محذوفة",
				"tool.invoked": "تم استدعاء {name}"
			},
			"schedule.manager": {
				"panel": "المهام الآلية",
				"title": "المهام الآلية",
				"new.action": "جديد",
				"list.label": "قائمة المهام",
				"list.nextPrefix": "وقت الجدولة التالي: ",
				"list.loading": "جارٍ تحميل المهام…",
				"list.error": "تعذّر تحميل المهام.",
				"list.retry": "إعادة المحاولة",
				"list.empty": "لا مهام بعد. تظهر هنا المهام التي تُنشأ في جلساتك.",
				"list.emptyInactive": "لا مهام آلية غير نشطة",
				"list.noMatches": "لا مهام مطابقة",
				"search.label": "البحث في المهام",
				"search.placeholder": "ابحث في المهام الآلية",
				"search.clear": "مسح البحث",
				"empty.action": "مهمة آلية جديدة",
				"statusFilter.label": "حالة المهمة",
				"statusFilter.all": "الكل",
				"status.active": "مفعّلة",
				"status.inactive": "غير نشطة",
				"detail.label": "تفاصيل المهمة",
				"detail.close": "إغلاق التفاصيل",
				"detail.more": "إجراءات المهمة الآلية",
				"detail.nextRun": "التشغيل التالي",
				"detail.tabs": "طرق عرض تفاصيل المهمة",
				"detail.rule": "القواعد",
				"detail.records": "السجلات",
				"delivery.empty": "لا سجل تسليم متاح",
				"delivery.loading": "جارٍ تحميل سجلات التسليم…",
				"delivery.error": "تعذّر تحميل سجلات التسليم.",
				"delivery.notFound": "لم تعد هذه المهمة متاحة.",
				"delivery.cursorError": "تم تحديث السجلات.",
				"delivery.retry": "إعادة المحاولة",
				"delivery.refresh": "تحديث",
				"delivery.loadMore": "تحميل المزيد",
				"delivery.expand": "توسيع",
				"delivery.collapse": "طيّ",
				"delivery.pruned": "تم مسح سجلات تسليم أقدم",
				"delivery.retention": "قواعد الاحتفاظ",
				"delivery.retentionBounds": "تحتفظ كل مهمة بما يصل إلى {records} من سجلات التسليم خلال آخر {days} يومًا.",
				"delivery.retentionExplanation": "عند حفظ سجل جديد، تُمسح السجلات الأقدم خارج هذه الحدود تلقائيًا. مسح السجلات لا يوقف المهمة.",
				"detail.name": "اسم المهمة الآلية",
				"detail.instruction": "تعليمات المهمة الآلية",
				"detail.status": "الحالة",
				"detail.next": "وقت الجدولة التالي",
				"detail.frequency": "التكرار",
				"detail.id": "معرّف المهمة",
				"detail.session": "الجلسة المرتبطة",
				"detail.openSession": "الجلسة المرتبطة: فتح الجلسة الأصلية",
				"detail.openSessionTitle": "الجلسة المرتبطة {title}: فتح الجلسة الأصلية",
				"detail.sessionLoading": "جارٍ تحميل معلومات الجلسة الأصلية.",
				"detail.sessionArchived": "الجلسة الأصلية مؤرشفة.",
				"detail.sessionUnavailable": "الجلسة الأصلية غير متاحة.",
				"detail.missing": "المهمة غير متاحة. ربما حُذفت.",
				"delivery.label": "سجل التسليم المحفوظ",
				"frequency.once": "مرة واحدة",
				"frequency.every": "كل {value} {unit}",
				"timing.date": "التاريخ",
				"timing.time": "الوقت",
				"timing.hour": "الساعة",
				"timing.minute": "الدقيقة",
				"timing.second": "الثانية",
				"timing.prevMonth": "الشهر السابق",
				"timing.nextMonth": "الشهر التالي",
				"timing.zone": "المنطقة الزمنية",
				"timing.zoneSearch": "ابحث حسب إزاحة UTC أو معرّف IANA أو المدينة",
				"timing.zoneNoResults": "لا مناطق زمنية مطابقة",
				"timing.interval": "التكرار كل",
				"timing.intervalIncrease": "زيادة الفاصل",
				"timing.intervalDecrease": "إنقاص الفاصل",
				"timing.unit.hour": "ساعات",
				"timing.unit.minute": "دقائق",
				"timing.unit.second": "ثوانٍ",
				"timing.intervalHint.hour": "ساعة واحدة على الأقل. يُحسب الفاصل من إنشاء المهمة أو آخر تغيير للقاعدة ولا يعتمد على المناطق الزمنية.",
				"timing.intervalHint.minute": "دقيقة واحدة على الأقل. يُحسب الفاصل من إنشاء المهمة أو آخر تغيير للقاعدة ولا يعتمد على المناطق الزمنية.",
				"timing.intervalHint.second": "60 ثانية على الأقل. يُحسب الفاصل من إنشاء المهمة أو آخر تغيير للقاعدة ولا يعتمد على المناطق الزمنية.",
				"timing.zoneNoStored": "المهمة أحادية التنفيذ تحفظ لحظة الهدف فقط، لا المنطقة الزمنية. يُفسَّر التاريخ والوقت بالمنطقة الزمنية المحددة.",
				"timing.inactive": "المهام غير النشطة للقراءة فقط. لا يمكن تعديل توقيتها.",
				"timing.conflict": "تغيّرت هذه المهمة أثناء التعديل. تم الاحتفاظ بمسودتك. ",
				"timing.notFound": "لم تعد هذه المهمة متاحة. تم الاحتفاظ بمسودتك؛ ألغِ لإغلاق المحرر.",
				"timing.subagentSession": "هذه الجلسة تابعة لوكيل فرعي، والوكلاء الفرعيون لا يتلقون التذكيرات المسلّمة أبدًا.",
				"timing.invalid": "أدخل تاريخًا ووقتًا صالحين، أو تحقق من حقول التوقيت.",
				"timing.invalidZone": "أدخل منطقة زمنية IANA صالحة، مثل Asia/Shanghai.",
				"timing.notFuture": "اختر تاريخًا ووقتًا في المستقبل.",
				"timing.invalidInterval": "أدخل فاصلًا لا يقل عن دقيقة واحدة.",
				"timing.invalidInterval.hour": "أدخل فاصلًا لا يقل عن ساعة واحدة.",
				"timing.invalidInterval.minute": "أدخل فاصلًا لا يقل عن دقيقة واحدة.",
				"timing.invalidInterval.second": "أدخل فاصلًا لا يقل عن 60 ثانية.",
				"timing.error": "تعذّر تأكيد تحديث التوقيت. تم الاحتفاظ بمسودتك. تحقق من المهمة قبل إعادة المحاولة.",
				"rule.title": "وقت التشغيل",
				"rule.repeat": "التكرار",
				"rule.weekday": "يوم الأسبوع",
				"rule.weekdayOption": "يوم الأسبوع {weekday}",
				"rule.unsaved": "تغييرات غير محفوظة",
				"rule.save": "حفظ التغييرات",
				"rule.saving": "جارٍ الحفظ…",
				"rule.cancel": "إلغاء",
				"rule.invalidTitle": "أدخل اسم مهمة لا يتجاوز 120 حرفًا.",
				"rule.invalidPrompt": "أدخل تعليمات المهمة.",
				"rule.once": "مرة واحدة",
				"rule.everyMinutes": "كل N دقائق",
				"rule.everyHours": "كل N ساعات",
				"rule.everySeconds": "كل N ثوانٍ",
				"rule.daily": "كل يوم",
				"rule.weekdays": "من الاثنين إلى الجمعة",
				"rule.weekly": "أسبوعيًا",
				"rule.cron": "مخصص",
				"rule.cronLabel": "تعبير Cron",
				"rule.cronInvalid": "أدخل تعبير cron من خمسة حقول، مثل 0 9 * * 1-5.",
				"cronForm.frequency": "التكرار",
				"cronForm.monthly": "شهريًا",
				"cronForm.weekly": "أسبوعيًا",
				"cronForm.daily": "كل يوم",
				"cronForm.dates": "في تواريخ محددة",
				"cronForm.dateOption": "اليوم {day}",
				"cronForm.atMinute": "عند الدقيقة",
				"cronForm.minuteIncrease": "زيادة الدقيقة",
				"cronForm.minuteDecrease": "إنقاص الدقيقة",
				"rule.zone.system": " (النظام)",
				"rule.error.conflict": "تغيّرت هذه المهمة قبل حفظ التحديث. يعرض الصف القاعدة المحفوظة؛ حاول مجددًا.",
				"rule.error.notFound": "لم تعد هذه المهمة متاحة.",
				"rule.error.unknown": "تعذّر تأكيد تحديث القاعدة. يعرض الصف القاعدة المحفوظة.",
				"delete.action": "حذف المهمة",
				"delete.title": "حذف هذه المهمة؟",
				"delete.description": "يوقف هذا تشغيل المهمة ويحذفها مع سجلات التسليم المحفوظة. ",
				"delete.confirm": "تأكيد الحذف",
				"delete.cancel": "إلغاء",
				"delete.close": "إغلاق تأكيد الحذف",
				"delete.pending": "جارٍ الحذف…",
				"toast.deleted": "تم حذف المهمة.",
				"toast.deleteFailed": "تعذّر حذف المهمة.",
				"card.open": "فتح",
				"card.openLabel": "فتح تفاصيل المهمة: {title}",
				"card.deleted": "محذوفة",
				"tool.invoked": "تم استدعاء {name}",
				"time.locale": "en",
				"time.utcPrefix": "UTC",
				"frequency.daily": "يوميًا في {time} ({timeZone})",
				"frequency.dailyLocal": "يوميًا في {time}",
				"frequency.weekly": "أسبوعيًا يوم {weekdays} في {time} ({timeZone})",
				"frequency.weeklyLocal": "أسبوعيًا يوم {weekdays} في {time}",
				"frequency.cron": "كرون {expression} ({timeZone})",
				"frequency.cronLocal": "كرون {expression}",
				"frequency.cronRule": "{rule} ({timeZone})",
				"cron.list.join": "، ",
				"cron.weekday.name": "{weekday}",
				"cron.weekday.range": "{from}–{to}",
				"cron.months": " في {months}",
				"cron.day.every": "كل يوم{months}",
				"cron.day.weekdays": "{weekdays}{months}",
				"cron.day.monthDays": "اليوم {days} من كل شهر{months}",
				"cron.day.both": "اليوم {days} من كل شهر أو {weekdays}{months}",
				"cron.day.bothStarred": "اليوم {days} من كل شهر و{weekdays}{months}",
				"cron.hours.range": "{from}–{to}",
				"cron.hours.list": "{hours}",
				"cron.time.everyMinute": "كل دقيقة",
				"cron.time.everyMinutes": "كل {step} دقائق",
				"cron.time.joinedEveryMinute": "كل دقيقة",
				"cron.time.joinedEveryMinutes": "كل {step} دقائق",
				"cron.time.everyHour": "كل ساعة",
				"cron.time.joinedEveryHour": "كل ساعة",
				"cron.time.everyNHours": "كل {count} ساعات",
				"cron.time.joinedEveryNHours": "كل {count} ساعات",
				"cron.time.hourlyAt": "كل ساعة عند الدقيقة {minutes}",
				"cron.time.joinedHourlyAt": "كل ساعة عند الدقيقة {minutes}",
				"cron.time.hoursEveryMinute": "كل دقيقة خلال الساعات {hours}",
				"cron.time.hoursEveryMinutes": "كل {step} دقائق خلال الساعات {hours}",
				"cron.time.at": "في {times}",
				"cron.time.hoursAt": "عند الدقيقة {minutes} من الساعات {hours}",
				"frequency.weekday.join": "، ",
				"frequency.weekday.1": "الاثنين",
				"frequency.weekday.2": "الثلاثاء",
				"frequency.weekday.3": "الأربعاء",
				"frequency.weekday.4": "الخميس",
				"frequency.weekday.5": "الجمعة",
				"frequency.weekday.6": "السبت",
				"frequency.weekday.7": "الأحد",
				"unit.day.one": "يوم",
				"unit.day.other": "أيام",
				"unit.hour.one": "ساعة",
				"unit.hour.other": "ساعات",
				"unit.minute.one": "دقيقة",
				"unit.minute.other": "دقائق",
				"unit.second.one": "ثانية",
				"unit.second.other": "ثوانٍ",
				"relative.now": "مستحقة الآن",
				"relative.future": "خلال {value} {unit}",
				"relative.overdue": "متأخرة {value} {unit}"
			},
			"secretMask": {
				"secret.reveal": "إظهار السر",
				"secret.hide": "إخفاء السر"
			},
			"settings": {
				"trigger": "الإعدادات",
				"shortcut.open": "فتح الإعدادات",
				"desktop.update.available": "تحديث",
				"desktop.update.checking": "جارٍ التحقق من التحديثات…",
				"desktop.update.progress": "{percent}%",
				"desktop.update.verifying": "جارٍ التحقق من ملفات التحديث…",
				"desktop.update.installing": "جارٍ التحضير لإعادة التشغيل…",
				"desktop.update.ready": "تثبيت وإعادة التشغيل",
				"desktop.update.retry": "إعادة محاولة التحديث",
				"desktop.update.versionDetail": "{label}: {version}",
				"desktop.update.downloadDetail": "تنزيل التحديث: {percent}%\nالإصدار الهدف: {version}",
				"desktop.update.checkFailed": "تعذّر التحقق من التحديثات. يرجى المحاولة لاحقاً.",
				"desktop.update.downloadFailed": "تعذّر تنزيل التحديث. يرجى المحاولة مجدداً.",
				"desktop.update.installFailed": "تعذّر تثبيت التحديث. يرجى المحاولة لاحقاً.",
				"desktop.update.checkNetworkFailed": "تعذّر التحقق من التحديثات. تحقق من اتصالك وأعد المحاولة.",
				"desktop.update.downloadNetworkFailed": "تعذّر تنزيل التحديث. تحقق من اتصالك وأعد المحاولة.",
				"desktop.update.installNetworkFailed": "تعذّر تثبيت التحديث. تحقق من اتصالك وأعد المحاولة.",
				"desktop.update.stopFailed": "تعذّر إيقاف المهام بأمان. لم يُثبَّت التحديث. يرجى المحاولة لاحقاً.",
				"desktop.update.tasksChanged": "بدأت مهام جديدة. أكّد مجدداً لإيقاف المهام والتحديث.",
				"desktop.update.tasksUnavailable": "حالة المهام غير متاحة. أعد محاولة التحديث عندما تصبح مساحة العمل جاهزة.",
				"title": "الإعدادات",
				"close": "إغلاق",
				"openDocument": "فتح ملف التهيئة",
				"openDocument.error": "تعذّر فتح ملف التهيئة",
				"general.nav": "عام",
				"general.currentVersion": "الإصدار الحالي: {version}",
				"developerTools.title": "إظهار عرض الشيفرة",
				"developerTools.error": "تعذّر الحفظ. يرجى إعادة المحاولة.",
				"developerTools.description": "يُظهر المسار وفروقات الشيفرة وجميع الإعدادات المسبقة للوكيل",
				"connection.error": "انقطع الاتصال",
				"connection.connecting": "جارٍ إعادة الاتصال",
				"connection.connected": "متصل",
				"connection.reconnect": "انقطع الاتصال، أعد الاتصال الآن",
				"connection.restart": "جارٍ إعادة الاتصال، أعد الاتصال الآن",
				"hostRelease.title": "تغيّر إصدار الخدمة",
				"hostRelease.description": "تغيّر إصدار الخدمة. أوقفت هذه الصفحة التحديثات المباشرة؛ أعد تحميل الصفحة لتحميل الإصدار الجديد.",
				"hostRelease.service": "الخدمة",
				"hostRelease.page": "الصفحة",
				"hostRelease.unknown": "غير معروف",
				"hostRelease.reload": "أعد التحميل لتحميل الإصدار الجديد",
				"hostRelease.later": "ليس الآن"
			},
			"settings.account": {
				"modelSignInRequired": "النموذج غير متاح. يرجى تسجيل الدخول وإعادة المحاولة.",
				"sessionExpired": "لقد سجّلت الخروج من حسابك، يرجى تسجيل الدخول مجدداً.",
				"close": "إغلاق",
				"addApiKey": "إضافة مفتاح API",
				"retry": "تسجيل الدخول مجددًا",
				"loginTitle": "ابدأ الآن",
				"loginDescription": "سجّل الدخول إلى حساب DeepSeek أو أضف مفتاح API للبدء. مشاريعك وملفاتك محفوظة محليًا.",
				"browserTitle": "في انتظار تسجيل الدخول",
				"browserPrompt": "لم تُفتح الصفحة تلقائيًا؟",
				"copyLink": "نسخ رابط تسجيل الدخول",
				"copiedLink": "تم نسخ الرابط",
				"copyFailed": "فشل النسخ",
				"browserDescription": "، ثم افتحه في المتصفح لإكمال تسجيل الدخول.",
				"timeoutTitle": "انتهت مهلة تسجيل الدخول",
				"timeoutDescription": "سجّل الدخول مجددًا للمتابعة.",
				"failureTitle": "تعذّر تسجيل الدخول",
				"platformFailed": "تعذّر إكمال العملية. أعد المحاولة.",
				"platformRetry": "إعادة المحاولة",
				"loading": "جارٍ التحميل…",
				"backToHarness": "العودة إلى DeepSeek Harness",
				"settings": "الإعدادات",
				"contactUs": "الملاحظات",
				"menu": "قائمة الحساب",
				"nav": "الحساب",
				"signedIn": "تم تسجيل الدخول إلى DeepSeek",
				"signedOut": "لم يتم تسجيل الدخول",
				"signIn": "تسجيل الدخول",
				"signOut": "تسجيل الخروج",
				"signOutUnknownDescription": "تعذّر التحقق من المهام قيد التشغيل. قد يؤدي تسجيل الخروج إلى مقاطعة المهام التي تستخدم هذا الحساب. هل تريد تسجيل الخروج الآن؟",
				"signOutDescription": "لن يؤدي تسجيل الخروج إلى حذف أي بيانات. يمكنك تسجيل الدخول إلى هذا الحساب مرة أخرى.",
				"signOutRunningDescription": "توجد مهام قيد التشغيل حالياً. سيؤدي تسجيل الخروج إلى مقاطعتها. هل تريد تسجيل الخروج الآن؟",
				"cancel": "إلغاء",
				"open": "فتح المتصفح",
				"initializing": "جارٍ بدء تسجيل الدخول…",
				"waiting": "المتابعة في متصفحك",
				"completing": "جارٍ إكمال تسجيل الدخول…",
				"expired": "انتهت صلاحية تسجيل الدخول. حاول مجددًا.",
				"failed": "تعذّر إكمال العملية. أعد المحاولة.",
				"noResponse": "حدث خطأ ما. يرجى التحقق من اتصال الشبكة وإعادة المحاولة.",
				"settingsSignedOutTitle": "أنت غير مسجّل الدخول إلى DeepSeek Harness",
				"settingsSignedOutDescription": "سجّل الدخول إلى DeepSeek Harness للحصول على مفتاح API المخصص لك",
				"signInDescription": "استخدم حساب DeepSeek الخاص بك للبدء.",
				"profileUnavailable": "تفاصيل الحساب غير متاحة بعد.",
				"balance": "الرصيد المشحون",
				"bonusBalance": "رصيد ممنوح",
				"balanceUnavailable": "عرض على المنصة",
				"balanceSignedOut": "سجّل الدخول للعرض",
				"accountInfo": "مزيد من معلومات الحساب",
				"more": "المزيد",
				"usage": "عرض الاستخدام",
				"topUp": "شحن الرصيد",
				"quotaTitle": "لا يوجد رصيد متاح",
				"quotaDescription": "لا يستطيع DeepSeek Harness بدء مهمة جديدة بهذا الحساب في ظل عدم توفر رصيد. هل ترغب في شحن الرصيد؟ يمكنك الشحن لاحقاً أيضاً من الإعدادات ← الحساب.",
				"quotaTopUp": "شحن الرصيد",
				"bonusNoticeTitle": "تم إيداع مكافأة",
				"onboardingArtworkLocale": "en",
				"onboardingWelcome": "مرحبًا بك في",
				"onboardingBrand": "DeepSeek Harness",
				"onboardingIntroduction": "يعمل DeepSeek Harness في مجلد محلي ويستخدم أدوات لقراءة الملفات وكتابتها على حاسوبك. يمكنه مساعدتك في البحث وتنظيم المعلومات وإنشاء المستندات والجداول وكتابة الشيفرة وحل المشكلات وغير ذلك.",
				"onboardingStart": "ابدأ الآن",
				"onboardingCredit": "إضافة أرصدة",
				"onboardingCreditDescription": "يحتسب DeepSeek Harness الأرصدة بناءً على التوكنات التي تستخدمها النماذج والأدوات. أضف أرصدة مسبقًا للحفاظ على استمرار مهامك دون انقطاع. يُستخدم رصيدك فقط أثناء عمل الوكيل على مهمة.",
				"onboardingTopUp": "إضافة أرصدة",
				"onboardingLater": "التالي",
				"onboardingFundedTopUp": "إضافة أرصدة",
				"onboardingPurposePrefix": "بماذا تريد",
				"onboardingPurposeSuffix": "أن نساعدك؟",
				"onboardingPurposeDescription": "سنكيّف الواجهة والأدوات لتناسب طريقة عملك.",
				"onboardingOffice": "العمل المكتبي والإبداعي",
				"onboardingOfficeDescription": "حرّر المستندات ونظّم البيانات وأنشئ العروض التقديمية وغير ذلك",
				"onboardingDevelopment": "البرمجة والتطوير",
				"onboardingDevelopmentDescription": "حرّر الشيفرة وأصلح المشكلات ونفّذ الأوامر وأدر ملفات المشروع وغير ذلك",
				"onboardingContinue": "متابعة",
				"onboardingProcess": "كم من التفاصيل تريد رؤيتها؟",
				"onboardingProcessDescription": "يغيّر هذا طريقة عرض التقدم فقط، لا ما يستطيعه DeepSeek Harness.",
				"onboardingCompact": "النتائج فقط",
				"onboardingCompactDescription": "اطّلع على النتائج فقط في واجهة بسيطة وواضحة",
				"onboardingStandard": "التفاصيل الأساسية",
				"onboardingStandardDescription": "ركّز على النتائج مع عرض أهم الخطوات والإجراءات فقط",
				"onboardingDetailed": "كل التفاصيل",
				"onboardingDetailedDescription": "اطّلع على العملية كاملة لسهولة التصحيح واستكشاف المشكلات",
				"onboardingEnter": "فتح التطبيق",
				"onboardingBack": "رجوع",
				"onboardingSkip": "تخطٍّ",
				"onboardingSkipTitle": "تخطّي التهيئة؟",
				"onboardingSkipDescription": "يمكنك تغيير طريقة عرض التقدم والأداء والاستخدام، أو تمكين أدوات البرمجة، في أي وقت من الإعدادات ← عام.",
				"onboardingKeepSetting": "متابعة التهيئة",
				"onboardingNoCreditTitle": "تخطّي إضافة الأرصدة؟",
				"onboardingNoCreditDescription": "لا يمكن لـ DeepSeek Harness بدء مهام جديدة دون أرصدة. يمكنك إضافتها لاحقًا من الإعدادات ← الحساب.",
				"onboardingUnderstood": "فهمت",
				"onboardingGoTopUp": "إضافة أرصدة",
				"onboardingSaveFailed": "تعذّر حفظ الإعدادات. حاول مجددًا.",
				"onboardingRetry": "إعادة المحاولة",
				"onboardingLoading": "جارٍ تحميل الإعدادات…"
			},
			"settings.agentLoop": {
				"title": "حلقة الوكيل",
				"description": "تحكّم في كيفية إرسال الوكيل لاستدعاءات الأدوات.",
				"maxParallel": "استدعاءات الأدوات المتوازية",
				"maxParallelHint": "الحد الأعلى للاستدعاءات المتوازية الآمنة التي تعمل في آن واحد ضمن خطوة واحدة.",
				"overridden": "مُخصَّص",
				"reset": "إعادة التعيين إلى الافتراضي",
				"readOnly": "يخزّن هذا النشر الإعدادات للقراءة فقط.",
				"unavailable": "هذه الإضافة غير محمّلة، لذا لا يمكن تهيئتها الآن.",
				"save": "حفظ",
				"saving": "جارٍ الحفظ…",
				"saveFailed": "لم يقبل النشر هذه القيم؛ تُركت لك لتصحيحها.",
				"invalidNumber": "أدخل رقماً، أو اترك الحقل فارغاً لاستخدام الافتراضي."
			},
			"settings.agentPreset": {
				"builtInGroup": "مدمج",
				"customGroup": "مخصص",
				"sectionIntro": "اختر أدوات الوكيل وطريقة عمله. استخدم الوضع القياسي للمهام اليومية، أو وضع المنشئ لإضافة قدرات إلى DSH.",
				"seatHint": "اختر إعداد الوكيل المسبق لمهمتك الجديدة",
				"headerHint": "إعداد الوكيل المسبق المختار عند بدء هذه المهمة",
				"nav": "إعدادات الوكيل المسبقة",
				"setDefault": "تعيين كافتراضي للمهام الجديدة",
				"view": "عرض الإعداد",
				"presetStandardName": "الوضع القياسي",
				"presetStandardDescription": "العمل مع الشيفرة والملفات والمعلومات. مناسب لمعظم المهام، مع البحث والتحرير وأوامر الطرفية وأدوات أخرى حسب الحاجة.",
				"presetPtcName": "وضع PTC",
				"presetPtcDescription": "يتضمن جميع إمكانات الوضع القياسي. وهو أنسب للمهام التي تستدعي الأدوات على دفعات ثم تقوم بتصفية النتائج أو تنظيمها أو إزالة تكرارها أو عدّها أو تلخيصها.",
				"presetMinimalName": "الوضع الأدنى",
				"presetMinimalDescription": "يستخدم الوكيل طرفية وقراءة صور مع ضغط السياق. مفيد للاختبار ومقارنة الأداء الأساسي.",
				"presetCordisName": "وضع المنشئ",
				"presetCordisDescription": "خصّص DSH عبر المحادثة. دع الوكيل يكتب إضافات تضيف ميزات أو واجهة، أو يدمج الأدوات والتوجيهات لإنشاء وضعك الخاص.",
				"inUse": "الافتراضي للمهام الجديدة",
				"noDescription": "لا يوجد وصف.",
				"brokenBadge": "تعذّر التحميل",
				"switchRefused": "تعذّر التبديل إلى {name}: {reason}",
				"standardUnavailable": "الوضع القياسي غير متاح. استعده أو اختر وضعاً آخر متاحاً.",
				"close": "إغلاق",
				"creatorDraft": "دع الوكيل يساعدني في إنشاء إعداد مسبق",
				"createPlugin": "دع الوكيل ينشئ إضافة",
				"createPluginDescription": "ادخل وضع المنشئ وأنشئ إضافة DSH خاصة بك",
				"createPluginChecking": "جارٍ التحقق من توفر وضع المنشئ",
				"createPluginUnavailable": "غير متاح مؤقتاً. أعد فتح هذه القائمة للمحاولة",
				"createPluginMissing": "وضع المنشئ غير مضمّن في هذه التهيئة",
				"modeExplanation": "تفاصيل الوضع",
				"howToUse": "طريقة الاستخدام",
				"guideSections": "أقسام الدليل",
				"guideExampleTask": "مهمة مثال",
				"guideCopy": "نسخ",
				"guideCopied": "تم النسخ",
				"guideFootnotes": "الحواشي",
				"guideStandardIntro": "اختر الوضع القياسي عند بدء مهمة جديدة. صف ما تريد إنجازه، وأشر إلى الملفات ذات الصلة، واشرح كيفية التحقق من النتيجة.",
				"guidePtcIntro": "اختر وضع PTC عند بدء مهمة جديدة. حدّد ملفات الإدخال وقواعد المعالجة وصيغة الإخراج. الوكيل يكتب الشيفرة.",
				"guideMinimalIntro": "اختر الوضع الأدنى لمهمة جديدة. للمقارنة، أبقِ النموذج والصلاحيات والمدخلات وحالة مساحة العمل الابتدائية ثابتة بين التشغيلات.",
				"guideCordisIntro": "اختر وضع المنشئ لمهمة جديدة. صف القدرة التي تريدها، وأين يجب أن تظهر، وكيف ستتحقق منها."
			},
			"settings.models": {
				"deepSeekAccount": "حساب DeepSeek",
				"addMode": "طريقة الإضافة",
				"addCatalog": "مزوّد نماذج من طرف ثالث",
				"addCustom": "API لنموذج مخصص",
				"addCatalogHint": "اختر OpenAI أو Anthropic أو Kimi أو أي مزوّد آخر من الكتالوج المدمج وأدخل مفتاح API الخاص به.",
				"addCustomHint": "اربط خادماً وسيطاً أو خادماً مستضافاً ذاتياً أو أي نقطة نهاية أخرى متوافقة مع OpenAI أو Anthropic عبر عنوان URL الأساسي والبروتوكول والنماذج.",
				"addCatalogExhausted": "جميع مزوّدي الكتالوج مُهيَّؤون بالفعل.",
				"addCustomUnavailable": "لا يتوفر أي بروتوكول API يمكن إعلانه.",
				"accountSignedIn": "تم تسجيل الدخول",
				"keyReveal": "إظهار السر",
				"keyHide": "إخفاء السر",
				"keyPlaceholderFallback": "اتركه فارغاً لاستخدام متغير البيئة للمصادقة ({hint})",
				"keyPlaceholderSaved": "اتركه فارغاً لاستخدام بيانات الاعتماد المحفوظة",
				"keyFallbackMissing": "لم يُعثر على متغير البيئة. أدخل مفتاح API، أو هيّئ {hint} في متغيرات بيئتك.",
				"keyFallbackDetected": "تم العثور على متغير البيئة. ({hint})",
				"keyFallbackDetectedHidden": "تم العثور على متغير البيئة.",
				"keyFallbackUnchecked": "لم يتم تأكيد حالة بيانات اعتماد البيئة.",
				"keyHelp": "تُستخدم بيانات الاعتماد المحفوظة أولاً. بدائل متغيرات البيئة المعروضة هنا بالترتيب: {env}. المصادر هي بيئة بدء التشغيل، ثم $cwd/.env، ثم $DSH_HOME/.env.",
				"authHelp": "تفاصيل المصادقة",
				"baseUrlEnvironment": "تهيئة نقطة نهاية المزوّد: {env}",
				"baseUrlConfigured": "نقطة النهاية المُهيَّأة من المزوّد",
				"baseUrlPlaceholder": "{url}",
				"deepSeekBaseUrl": "https://api.deepseek.com/anthropic (الافتراضي هو استخدام DEEPSEEK_BASE_URL)",
				"deepSeekEndpointHint": "استخدم نقطة نهاية API متوافقة مع Anthropic Messages.",
				"modelInputTypes": "أنواع الإدخال",
				"modelInputText": "نص",
				"modelInputImage": "صورة",
				"modelReasoning": "مستويات الاستدلال",
				"modelReasoningLevel": "المستوى",
				"modelReasoningValue": "قيمة API",
				"modelReasoningHelp": "حول مستويات الاستدلال",
				"modelReasoningHelpText": "تُرسَل قيمة API في حقل جهد الاستدلال في الطلب، مثل reasoning_effort في OpenAI. وهي تعتمد افتراضياً على اسم المستوى؛ وإذا حددت وثائق API الخاصة بمزوّد النموذج قيمة مختلفة فاتبعها. إيقاف يوقف الاستدلال ولا يحتاج إلى قيمة؛ وأي قيمة مكتوبة مسبقاً في التهيئة تبقى محفوظة وتُرسَل.",
				"modelReasoningNeedsLevel": "أضف مستوى واحداً على الأقل غير إيقاف، أو أوقف مستويات الاستدلال.",
				"modelReasoningValueRequired": "كل مستوى غير إيقاف يحتاج إلى قيمة API، ولا يمكن أن تكون أي قيمة فارغة.",
				"modelReasoningAdd": "إضافة مستوى",
				"modelReasoningRemove": "حذف مستوى",
				"modelReasoningOffValuePlaceholder": "يوقف الاستدلال",
				"fetchSearch": "البحث في النماذج",
				"fetchNoMatches": "لا نماذج مطابقة.",
				"fetchSelectAll": "تحديد الكل",
				"fetchDeselectAll": "إلغاء تحديد الكل",
				"protocolOpenAiCompletions": "OpenAI Chat Completions",
				"protocolOpenAiResponses": "OpenAI Responses",
				"protocolAnthropicMessages": "Anthropic Messages",
				"customBaseUrlInvalid": "أدخل عنوان URL صالحاً بصيغة HTTP أو HTTPS.",
				"customBaseUrlPlaceholder": "https://gateway.example/v1",
				"customAnthropicBaseUrlPlaceholder": "https://gateway.example",
				"settingsPathUnresolvable": "مسار الإعدادات غير قابل للتحديد",
				"welcomeTitle": "إشعار المعاينة",
				"welcomeBody": "لا يزال DeepSeek Harness 0.2 في مرحلة المعاينة، وتحتاج جوانب كثيرة إلى تحسين وصقل مستمرين. نرحّب بملاحظات واقتراحات جميع المطورين والمستخدمين. يستهدف تطبيق سطح المكتب الجديد الآن مجموعة واسعة من المستخدمين، ويمكن تمكين الميزات المتقدمة الخاصة بالمطورين من الإعدادات. من المتوقع أن تستمر ميزات منتج DeepSeek Harness وواجهات API للإضافات في التكرار والتطوير السريعين، وأن تستقر تدريجياً مع الوقت.\n\nنتطلع إلى استكشاف حدود الذكاء مع المستخدمين والمطورين حول العالم، بالاعتماد على بنية تحتية مفتوحة المصدر وقابلة لإعادة الاستخدام والتركيب. ندعو الجميع إلى تحويل أفكارهم إلى واقع باستخدام DeepSeek Harness والمشاركة في المجتمع لإثراء منظومة الإضافات.",
				"welcomeContinue": "متابعة"
			},
			"settings.permission": {
				"title": "الأذونات",
				"description": "اختر وضع الأذونات الافتراضي للجلسات الجديدة",
				"loading": "جارٍ التحميل",
				"unavailable": "غير متاح",
				"preset.readOnly": "للقراءة فقط",
				"preset.workspaceWrite": "الكتابة في مساحة العمل",
				"preset.fullAccess": "وصول كامل",
				"confirm.title": "تمكين الوصول الكامل؟",
				"confirm.description": "الوصول الكامل يقلّل خطوات التأكيد ويتيح مباشرة تنفيذ مزيد من الإجراءات، بما فيها العمليات الحساسة وتغيير الملفات أو الأوامر الخارجية. استخدمه فقط عندما تثق بالمهام اللاحقة.",
				"confirm.acknowledge": "أفهم المخاطر وأرغب في المتابعة",
				"confirm.cancel": "إلغاء",
				"confirm.enable": "تمكين الوصول الكامل",
				"mode": "وضع الوصول، الحالي: {name}",
				"close": "إغلاق",
				"auto.label": "مراجعة تلقائية",
				"auto.badge": "EXP",
				"auto.description": "يعمل دون صندوق رمل؛ تُجرى مراجعة تجريبية بواسطة النموذج نفسه قبل كل استدعاء أداة أصلي وكل استدعاء داخلي في PTC.",
				"auto.confirm.title": "تمكين المراجعة التلقائية (تجريبية)؟",
				"auto.confirm.description": "لا تستخدم المراجعة التلقائية صندوق رمل. قبل كل استدعاء أداة أصلي وكل استدعاء داخلي في PTC، تراجعها نفس النموذج المستخدم في الوكيل الحالي؛ والاستدعاءات التي ترفضها المراجعة توافق عليها أنت أو ترفضها. لا تزال هذه الميزة تجريبية، وقد تسمح أو ترفض عن طريق الخطأ، وتستهلك رموز token إضافية.",
				"auto.confirm.acknowledge": "أدرك هذه المخاطر وأرغب في المتابعة",
				"auto.confirm.enable": "تمكين المراجعة التلقائية"
			},
			"settings.pluginInventory": {
				"tab": "قائمة الإضافات",
				"loading": "جارٍ قراءة الإضافات…",
				"clientSyncing": "جارٍ مزامنة الإضافات في هذه الصفحة…",
				"clientSyncFailed": "تعذّرت مزامنة بعض الإضافات في هذه الصفحة. لم يتغيّر تمكين المضيف.",
				"clientSyncRetry": "إعادة محاولة هذه الصفحة",
				"error": "الإضافات غير متاحة مؤقتًا.",
				"metadataError": "خطأ في بيانات تعريف الحزمة: {error}",
				"retry": "إعادة المحاولة",
				"search": "البحث في الإضافات",
				"empty": "لا توجد إضافات متاحة.",
				"emptySearch": "لا توجد إضافات مطابقة.",
				"presetTitle": "إضافات الجلسة",
				"presetSubtitle": "تُركَّب لكل جلسة بواسطة الإعدادات المسبقة للوكيل",
				"switcherLabel": "اختر الإعداد المسبق للوكيل المراد فحصه",
				"presetOptionDefault": "{name} (الافتراضي)",
				"presetOptionBroken": "{name} (فشل التحميل)",
				"globalTitle": "الإضافات العامة",
				"globalSubtitle": "مشتركة بين النظام وكل جلسة",
				"presetProvidedDetail": "معطّلة عمومياً؛ توفّرها الإعدادات المسبقة للوكيل لكل جلسة",
				"enabledIn": "ممكّنة في",
				"matchesInOtherPresets": "{count} تطابق آخر في إعدادات مسبقة أخرى: ",
				"enabledTag": "مفعّلة",
				"disabledTag": "معطّلة",
				"conditionalTag": "شرطية",
				"presetEnabledTag": "عبر الإعدادات المسبقة",
				"failedTag": "فشل",
				"moduleLabel": "الوحدة",
				"fromPreset": "من",
				"condition": "تُعطَّل عندما",
				"configuration": "الإعداد",
				"runtime": "الحالة",
				"unobserved": "غير قيد التشغيل",
				"pending": "في انتظار الاعتماديات",
				"loadingPhase": "جارٍ التحميل",
				"active": "قيد التشغيل",
				"failed": "فشل البدء",
				"unloading": "جارٍ إلغاء التحميل"
			},
			"settings.plugins": {
				"nav": "الإضافات المدمجة",
				"title": "الإضافات المدمجة",
				"intro": "افحص الإضافات التي يتضمنها هذا التنصيب.",
				"tabs": "طرق عرض الإضافات",
				"empty": "لا يعرض هذا التنصيب أي واجهات إضافات."
			},
			"settings.sessionLog": {
				"title": "رفع سجل الجلسة عند استخدام API النماذج الرسمي",
				"description": "ساعد في تحسين نماذج DeepSeek ومنتجاتها.",
				"saved": "تم حفظ التفضيل",
				"failed": "تعذّر حفظ التفضيل"
			},
			"settings.shell": {
				"title": "الطرفية",
				"description": "حدّد أقصى مدة تشغيل لكل أمر وأقصى حجم لمخرجاته.",
				"timeoutMs": "مهلة الأمر (ms)",
				"timeoutMsHint": "المدة التي يمكن أن يعملها الأمر قبل إنهائه.",
				"maxOutputBytes": "الحد الأعلى للمخرجات لكل تدفق (بايت)",
				"maxOutputBytesHint": "تُحفظ المخرجات الزائدة عن ذلك في ملف مؤقت بدلاً من فقدانها.",
				"overridden": "مُخصَّص",
				"reset": "إعادة التعيين إلى الافتراضي",
				"readOnly": "يخزّن هذا النشر الإعدادات للقراءة فقط.",
				"unavailable": "هذه الإضافة غير محمّلة، لذا لا يمكن تهيئتها الآن.",
				"save": "حفظ",
				"saving": "جارٍ الحفظ…",
				"saveFailed": "لم يقبل النشر هذه القيم؛ تُركت لك لتصحيحها.",
				"invalidNumber": "أدخل رقماً، أو اترك الحقل فارغاً لاستخدام الافتراضي."
			},
			"settings.subagent": {
				"overridden": "مُخصَّص",
				"reset": "إعادة التعيين إلى الافتراضي",
				"readOnly": "يخزّن هذا النشر الإعدادات للقراءة فقط.",
				"unavailable": "هذه الإضافة غير محمّلة، لذا لا يمكن تهيئتها الآن.",
				"save": "حفظ",
				"saving": "جارٍ الحفظ…",
				"saveFailed": "لم يقبل النشر هذه القيم؛ تُركت لك لتصحيحها.",
				"subagentTitle": "الوكيل الفرعي",
				"subagentDescription": "اضبط عمق تكرار الوكلاء الفرعيين وعددهم ونماذجهم.",
				"subagentLimitsTitle": "الحدود",
				"subagentMaxDepth": "أقصى عمق للتكرار",
				"subagentDepthHelpLabel": "حول أقصى عمق للتكرار",
				"subagentDepthHelp": "يحدّ من عدد مستويات الوكلاء الفرعيين التي يمكن للوكيل إنشاؤها.",
				"subagentDepthZero": "تعطيل الوكلاء الفرعيين",
				"subagentDepthOne": "الوكيل الرئيسي فقط يمكنه إنشاء وكلاء فرعيين",
				"subagentDepthOverride": "إذا حدّدت أداة أقصى عمق تكرار خاصاً بها، فذلك الإعداد هو المعتمد.",
				"subagentMaxActive": "حد توازي الوكلاء الفرعيين",
				"subagentCapacityHelpLabel": "حول حد توازي الوكلاء الفرعيين",
				"subagentCapacityHelp": "إجمالي الوكلاء الفرعيين النشطين تحت الوكيل الرئيسي نفسه عبر جميع مستويات التكرار. لا يُحتسب الوكيل الرئيسي. تُرفض طلبات البدء الجديدة عند بلوغ الحد.",
				"subagentDepthInvalid": "أدخل عدداً صحيحاً يساوي 0 أو أكثر.",
				"subagentCapacityInvalid": "أدخل عدداً صحيحاً يساوي 1 أو أكثر.",
				"subagentModelSelectionTitle": "اختيار النموذج",
				"subagentModelSelectionToggle": "السماح للوكلاء باختيار نماذج للوكلاء الفرعيين",
				"subagentModelSelectionChoose": "عند التمكين، يمكن للوكلاء اختيار مزوّد ونموذج ومستوى استدلال لكل وكيل فرعي من النماذج المصرّح بها أدناه. ينطبق على الجلسات الجديدة فقط.",
				"subagentModelSelectionAllowed": "النماذج التي يمكن للوكلاء اختيارها",
				"subagentModelSelectionLoading": "جارٍ تحميل النماذج…",
				"subagentModelSelectionLoadFailed": "تعذّر تحميل النماذج.",
				"subagentModelSelectionRetry": "إعادة المحاولة",
				"subagentModelSelectionPartial": "تعذّر تحميل بعض مزوّدي النماذج؛ تبقى الاختيارات المحفوظة قابلة للإزالة.",
				"subagentModelSelectionUnavailable": "غير متاح حالياً",
				"subagentModelSelectionUnavailableGroup": "محفوظ لكنه غير متاح حالياً",
				"subagentModelSelectionEmpty": "لا يعلن أي مزوّد نماذج عن نموذج حالياً.",
				"subagentModelSelectionRequired": "اختر نموذجاً واحداً على الأقل قبل الحفظ.",
				"subagentModelSelectionConflict": "تغيّرت الإعدادات في مكان آخر. تجاهل مسودتك وأعد المحاولة.",
				"subagentModelSelectionOff": "تستخدم الوكلاء الفرعية الافتراضيات المهيأة أو ترث نموذج الوكيل الأصل. ويُحتفظ باختيارات النماذج المحفوظة."
			},
			"settings.theme": {
				"appearance.title": "المظهر",
				"appearance.light": "فاتح",
				"appearance.dark": "داكن",
				"appearance.system": "حسب النظام",
				"fontSize.text.title": "حجم الخط",
				"fontSize.text.description": "يؤثر في محتوى المحادثة فقط",
				"fontSize.text.increase": "زيادة حجم الخط",
				"fontSize.text.decrease": "تصغير حجم الخط",
				"fontSize.code.title": "حجم خط الشيفرة",
				"fontSize.code.description": "يُستخدم لكتل الشيفرة والشيفرة المضمّنة ومخرجات الأدوات",
				"fontSize.code.increase": "زيادة حجم خط الشيفرة",
				"fontSize.code.decrease": "تصغير حجم خط الشيفرة",
				"fontSize.terminal.title": "حجم خط الطرفية",
				"fontSize.terminal.description": "يُستخدم لطرفية الشريط الجانبي",
				"fontSize.terminal.increase": "زيادة حجم خط الطرفية",
				"fontSize.terminal.decrease": "تصغير حجم خط الطرفية",
				"fontSize.unit": "px",
				"fontFamily.text.title": "خط النص",
				"fontFamily.text.description": "يُستخدم لواجهة المستخدم ونص المحادثة. افصل بين الخطوط بفواصل، واتركه فارغاً لاستخدام الافتراضي",
				"fontFamily.code.title": "خط الشيفرة",
				"fontFamily.code.description": "يُستخدم لكتل الشيفرة والشيفرة المضمّنة ومخرجات الأدوات. افصل بين الخطوط بفواصل، واتركه فارغاً لاستخدام الافتراضي",
				"fontFamily.terminal.title": "خط الطرفية",
				"fontFamily.terminal.description": "يُستخدم لطرفية الشريط الجانبي. افصل بين الخطوط بفواصل، واتركه فارغاً لاستخدام الافتراضي",
				"fontFamily.placeholder": "الافتراضي",
				"fontSize.more": "المزيد من إعدادات الخط"
			},
			"settings.webSearch": {
				"title": "البحث على الويب",
				"description": "هيّئ مزوّد البحث DeepSeek.",
				"useSearchApi": "استخدام Web Search API الجديد",
				"useSearchApiHint": "معطّل افتراضياً: يجري البحث عبر DeepSeek Messages. للاطلاع على ميزات Web Search API الجديد وأسعاره، راجع ",
				"searchGuide": "دليل البحث والجلب",
				"searchGuideUrl": "https://api-docs.deepseek.com/guides/search",
				"apiKey": "مفتاح API",
				"apiKeyHint": "يُخزَّن خارج ملف الإعدادات. اتركه فارغاً للإبقاء على المفتاح الحالي.",
				"apiKeySet": "تمت تهيئة مفتاح.",
				"apiKeyUnset": "لم تتم تهيئة أي مفتاح؛ ويمكن للمحادثات التي تستخدم نموذج حساب DeepSeek فقط البحث عبر نقطة النهاية الافتراضية.",
				"baseUrl": "عنوان URL الأساسي لـ Messages API",
				"baseUrlHint": "ضمّن بادئة API، مثل https://api.deepseek.com/anthropic/v1. يضيف المزوّد /messages. اتركه فارغاً لاستعادة الافتراضي.",
				"searchApiBaseUrl": "عنوان URL الأساسي لـ Search / Fetch API",
				"searchApiBaseUrlHint": "ضمّن بادئة API، مثل https://api.deepseek.com/v1/tools. يضيف المزوّد /search أو /fetch. اتركه فارغاً لاستعادة الافتراضي.",
				"maxUses": "الحد الأقصى لعمليات البحث لكل طلب",
				"maxUsesHint": "عدد عمليات البحث التي يمكن للنموذج المساعد تنفيذها ضمن طلب Messages واحد. ينطبق على Messages API فقط.",
				"count": "النتائج لكل بحث",
				"countHint": "النتائج المُعادة لكل استعلام: عدد صحيح من 1 إلى 50، والافتراضي 10. يتحكم هذا في عدد النتائج لا في نداءات البحث. لا تحتفظ web_search بمصادر أكثر من حد نتائجها الخاص.",
				"overridden": "مُخصَّص",
				"reset": "إعادة التعيين إلى الافتراضي",
				"readOnly": "يخزّن هذا النشر الإعدادات للقراءة فقط.",
				"unavailable": "هذه الإضافة غير محمّلة، لذا لا يمكن تهيئتها الآن.",
				"save": "حفظ",
				"saving": "جارٍ الحفظ…",
				"saveFailed": "لم يقبل النشر هذه القيم؛ تُركت لك لتصحيحها.",
				"invalidNumber": "أدخل رقماً، أو اترك الحقل فارغاً لاستخدام الافتراضي.",
				"invalidCount": "أدخل عدداً صحيحاً من 1 إلى 50، أو اتركه فارغاً لاستخدام الافتراضي."
			},
			"shortcuts": {
				"edit-label": "تحرير اختصار {command}",
				"record": "اضغط على اختصار",
				"record-help": "أفلت المفاتيح للحفظ. Tab يتنقل بين الإجراءات؛ Esc يلغي.",
				"web-help": "تركيبات المتصفح: Mod+/, Mod+Shift+,, Mod+Shift+.. مفتاح Mod هو Command على Mac وCtrl في ما عداه.",
				"unsupported-key": "هذا المفتاح غير مدعوم.",
				"reserved": "هذا التركيب محجوز لإجراءات النظام أو تحرير النص.",
				"modifier-required": "أضف Command أو Ctrl أو Alt إلى التركيبة.",
				"too-many-keys": "لا تضغط أكثر من مفتاحين غير معدِّلين. ارفع المفاتيح للمحاولة مجدداً.",
				"macos-web-help": "استخدم Command+/, Command+,, Command+Backslash, Control+Backquote, Command+Option+key, أو Command+Shift+key. التركيبات ذات ثلاثة أو أربعة معدِّلات مختلفة مدعومة أيضاً. قد لا تصل اختصارات المتصفح أو النظام إلى الصفحة.",
				"windows-web-help": "استخدم Ctrl+/, Ctrl+,, Ctrl+Alt+key, أو Ctrl+Shift+key. التركيبات ذات ثلاثة أو أربعة معدِّلات مختلفة مدعومة أيضاً. قد لا تصل اختصارات المتصفح أو النظام إلى الصفحة.",
				"unsupported-browser": "هذا المتصفح لا يدعم هذه التركيبة بعد.",
				"conflict": "مستخدم بالفعل بواسطة «{commands}»",
				"saved": "تم التعديل",
				"clear": "إزالة",
				"retry-save": "إعادة محاولة الحفظ",
				"reset": "استعادة الافتراضي",
				"reset-all": "استعادة كل الافتراضيات",
				"modified-count": "{count} مخصّص",
				"reset-title": "استعادة كل الاختصارات الافتراضية؟",
				"reset-description": "استعد الاختصارات الافتراضية لهذه المنصة. ستُستعاد كل الاختصارات المعدّلة أو المحذوفة. لا تتأثر المنصات الأخرى.",
				"cancel": "إلغاء",
				"reset-saved": "تمت استعادة الاختصارات الافتراضية",
				"close-confirmation": "إغلاق التأكيد",
				"reset-failed": "تعذّرت استعادة الافتراضيات. اختصاراتك لم تتغير. أعد المحاولة.",
				"review": "راجعت أحدث تهيئة",
				"stale": "تغيّرت تهيئة الاختصارات أو الأوامر المتاحة. راجع الارتباطات الأحدث قبل الحفظ.",
				"write-failed": "تعذّر الحفظ. اختصاراتك السابقة ومسودتك الحالية محفوظة. يرجى إعادة المحاولة.",
				"not-ready": "الاختصارات غير جاهزة. يرجى إعادة المحاولة.",
				"read": "تعذّرت قراءة {location}. تحقق من صلاحيات الوصول، ثم {reload}.",
				"invalid": "تهيئة الاختصارات في {location} تالفة. انسخ هذه التهيئة احتياطياً وأصلحها، ثم {reload}.",
				"future": "أُنشئت تهيئة الاختصارات في {location} بإصدار أحدث. رقِّ Harness وأعد المحاولة.",
				"web-document": "مدخل localStorage في هذا الموقع dsh.keybindings.v1",
				"desktop-document": "userData/keybindings.json",
				"web-reload": "أعد تحميل الصفحة",
				"desktop-reload": "أعد تشغيل Harness",
				"using-defaults": "الارتباطات الافتراضية مفعّلة.",
				"using-accepted": "تبقى آخر ارتباطات مقروءة بنجاح نشطة.",
				"native-failed": "تعذّر حماية تسجيل المفاتيح على سطح المكتب. اخرج من التسجيل وأعد المحاولة.",
				"global-hint": "افتح من أي مكان",
				"clear-search": "مسح البحث",
				"title": "اختصارات لوحة المفاتيح",
				"open": "فتح اختصارات لوحة المفاتيح",
				"settings": "اختصارات لوحة المفاتيح",
				"view": "تعديل الاختصارات",
				"description": "عرض وتحرير الاختصارات وإجراءات الإدخال المتاحة",
				"search": "بحث في الاختصارات",
				"close": "إغلاق اختصارات لوحة المفاتيح",
				"application": "التطبيق",
				"input": "إدخال الرسائل",
				"menus": "القوائم والحوارات",
				"approval": "منطقة الموافقة",
				"unbound": "لا اختصار",
				"empty": "لا اختصارات مطابقة",
				"move": "نقل تحديد القائمة",
				"select": "اختيار عنصر القائمة",
				"dismiss": "إغلاق القائمة أو الحوار الأعلى"
			},
			"sidebar": {
				"session.new": "جلسة جديدة",
				"session.new.label": "جلسة جديدة",
				"toggle.open": "فتح الشريط الجانبي",
				"toggle.collapse": "طيّ الشريط الجانبي",
				"panels.label": "اللوحات العامة"
			},
			"sidebarBrowser": {
				"type.label": "المتصفح",
				"guide.title": "المتصفح",
				"guide.description": "تصفّح صفحات الويب",
				"shortcut.noSession": "افتح جلسة أولاً",
				"address.placeholder": "أدخل عنوان HTTP(S)",
				"address.changed": "تغيّر عنوان URL",
				"back": "رجوع",
				"forward": "تقدم",
				"reload": "إعادة التحميل",
				"go": "انتقال",
				"external": "فتح في متصفح النظام",
				"sandbox.disable": "تعطيل قيود العزل",
				"sandbox.enable": "استعادة قيود العزل",
				"sandbox.warning": "قيود العزل معطّلة؛ يمكن للصفحة التنقل في التطبيق الأعلى واستخدام التنزيلات ونوافذ الحوار المنبثقة وأقفال الإدخال.",
				"start": "أدخل عنوان HTTP(S) لبدء التصفح",
				"loading": "جارٍ الفتح…",
				"restore.previous": "فُتح سابقًا",
				"restore.action": "استعادة الصفحة",
				"error.empty": "أدخل عنوانًا.",
				"error.invalid": "هذا العنوان غير صالح أو طويل جدًا.",
				"error.protocol": "يُدعم عنوانا HTTP وHTTPS فقط؛ استخدم معاينة المستندات للملفات المحلية.",
				"error.credentials": "لا يمكن أن تحتوي العناوين على اسم مستخدم أو كلمة مرور.",
				"error.application-origin": "لا يمكن للمتصفح المضمّن فتح تطبيق DSH نفسه.",
				"load.failed": "تعذّر تحميل الصفحة؛ أعد التحميل أو افتحها في متصفح النظام.",
				"load.failed.detail": "فشل تحميل الصفحة ({code}): {description}",
				"address.unknown": "تنقّلت الصفحة؛ لا يمكن للحاوية قراءة عنوان URL الجديد."
			},
			"sidebarCodePreview": {
				"copy": "نسخ",
				"copied": "تم النسخ"
			},
			"sidebarExcel": {
				"copy": "نسخ",
				"copied": "تم النسخ"
			},
			"sidebarFiles": {
				"shortcut.noSession": "اختر جلسة أولاً",
				"reload": "إعادة التحميل"
			},
			"sidebarImage": {
				"copy": "نسخ",
				"copied": "تم النسخ"
			},
			"sidebarOffice": {
				"copy": "نسخ",
				"copied": "تم النسخ"
			},
			"sidebarPdf": {
				"copy": "نسخ",
				"copied": "تم النسخ"
			},
			"sidebarRight": {
				"command.close": "إغلاق الصفحة أو النافذة الحالية",
				"command.refresh": "تحديث الصفحة الحالية",
				"command.noRefresh": "لا يمكن تحديث هذه الصفحة",
				"command.toggle": "تبديل الشريط الجانبي الأيمن",
				"command.fullscreen": "تبديل ملء الشاشة للوحة",
				"command.noSession": "اختر جلسة أولاً",
				"command.noFocus": "ركّز على لوحة في الشريط الجانبي الأيمن أولاً",
				"command.stale": "تغيّرت الصفحة؛ ركّز عليها مجددًا",
				"command.collapsed": "وسّع الشريط الجانبي الأيمن أولاً",
				"command.float": "هذا الإجراء غير متاح في لوحة عائمة",
				"command.empty": "افتح صفحة أولاً",
				"command.budget": "الحد الأقصى لوحتان",
				"command.width": "العرض غير كافٍ للتقسيم، وسّع الشريط الجانبي",
				"chrome.expand": "فتح الشريط الجانبي",
				"chrome.expandAria": "فتح الشريط الجانبي الأيمن",
				"chrome.collapse": "طيّ الشريط الجانبي",
				"chrome.collapseAria": "طيّ الشريط الجانبي الأيمن",
				"chrome.toFullscreen": "ملء الشاشة",
				"chrome.exitFullscreen": "الخروج من ملء الشاشة",
				"dock.emptyPane": "لوحة فارغة",
				"dock.splitPane": "تقسيم",
				"dock.splitPaneDisabled": "الحد الأقصى لوحتان",
				"dock.splitPaneNarrow": "العرض غير كافٍ للتقسيم، وسّع الشريط الجانبي",
				"dock.closeTab": "إغلاق",
				"dock.addTab": "تبويب جديد",
				"dock.dockFloat": "إعادة إلى الشريط الجانبي",
				"dock.closeFloat": "إغلاق",
				"dock.drop.center": "نقل إلى هنا",
				"dock.drop.left": "إضافة تقسيم يسار",
				"dock.drop.right": "إضافة تقسيم يمين",
				"dock.drop.top": "إضافة تقسيم أعلى",
				"dock.drop.bottom": "إضافة تقسيم أسفل",
				"tab.guide.title": "البدء",
				"tab.unavailable": "لا شيء هنا يمكنه عرض هذا النوع من المحتوى بعد."
			},
			"sidebarTerminal": {
				"shortcut.noSession": "اختر جلسة أولاً",
				"recoveryFailed": "فشل استرداد الطرفية: {message}",
				"shell": "اختيار الصدفة",
				"title": "الطرفية",
				"connecting": "جارٍ الاتصال…",
				"readonly": "هذا العرض للقراءة فقط.",
				"closed": "تم إغلاق الطرفية.",
				"rename": "اسم الطرفية",
				"unavailable": "غير متاح",
				"retry": "إعادة المحاولة",
				"cleanupFailed": "تعذّر إنهاء الطرفية «{title}»: {message}",
				"missingTerminal": "لم تعد هذه الطرفية موجودة. افتح طرفية جديدة.",
				"inputFull": "مخزن الإدخال ممتلئ. أعد الاتصال وحاول مجددًا.",
				"attachmentEnded": "انتهى اتصال الطرفية. أعد الاتصال للمتابعة.",
				"invalidOutput": "تعذّر استلام شاشة الطرفية. أعد الاتصال لاستردادها.",
				"terminalLimit": "تم الوصول إلى حد الطرفيات. أغلق الطرفيات غير المستخدمة وحاول مجددًا. تُحتسب الطرفيات المغلقة أيضًا ضمن الحد."
			},
			"skill": {
				"row.title": "المهارة",
				"row.running": "جارٍ تحميل المهارة",
				"row.preparing": "التحضير لتحميل المهارة",
				"row.failed": "فشل تحميل المهارة",
				"row.stopped": "أُوقف تحميل المهارة",
				"row.instructions": "التعليمات",
				"row.inspect": "فحص",
				"menu.userOnly": "للمستخدم فقط"
			},
			"slash.menu": {
				"command": "الأوامر",
				"skill": "المهارات",
				"subagent": "الوكلاء الفرعيون",
				"loading": "جارٍ التحميل…",
				"drill.aria": "تصفح المجلد",
				"drill.hint": "تصفح المجلد",
				"drill.key": "Tab",
				"crumbs.aria": "التنقل بين المجلدات",
				"suggestions.aria": "مقترحات المشغّل"
			},
			"subagent": { "retry": "إعادة المحاولة" },
			"trajectory": {
				"column.time": "الوقت",
				"column.model": "النموذج",
				"status.failed": "فشل",
				"status.completed": "مكتملة",
				"source.unknown": "غير معروف",
				"source.goal": "الهدف",
				"tab.source": "المصدر",
				"record.noOutput": "لا مخرجات",
				"details.close": "إغلاق التفاصيل",
				"details.status": "الحالة",
				"details.provider": "المزوّد",
				"details.model": "النموذج",
				"details.retry": "إعادة المحاولة",
				"details.source": "المصدر"
			},
			"workflowRun": {
				"status.running": "قيد التشغيل",
				"status.completed": "مكتملة",
				"status.failed": "فشل",
				"status.cancelled": "أُلغي"
			},
			"workspace": {
				"defaultWorkspace.failed": "تعذّر إنشاء مساحة العمل الافتراضية. استخدم خيار اختيار مساحة العمل لتحديد مجلد.",
				"draft.workspaceRequired": "اختر مساحة عمل أولاً.",
				"draft.initializationFailed": "تعذّر تعبئة المسودة. يرجى المحاولة بعد قليل.",
				"group.ungrouped": "غير مجمّعة",
				"session.new": "جلسة جديدة",
				"session.untitled": "بلا عنوان",
				"shortcut.noSession": "اختر جلسة أولاً",
				"shortcut.noPicker": "منتقي المجلدات غير متاح",
				"shortcut.directoryBusy": "جارٍ اختيار مساحة عمل أو إضافتها",
				"shortcut.noCompletedTurn": "لا تحتوي هذه الجلسة على دور مكتمل",
				"shortcut.forkFailed": "تعذّر تفريع الجلسة. حاول مجددًا.",
				"section.workspaces": "مساحات العمل",
				"section.sessions": "الجلسات",
				"viewOptions.label": "خيارات العرض",
				"groupBy.label": "التجميع حسب",
				"groupBy.workspace": "مساحة العمل",
				"groupBy.workspaceTree": "شجرة مساحة العمل",
				"groupBy.flat": "في قائمة واحدة",
				"orderBy.label": "الترتيب حسب",
				"orderBy.manual": "يدوي",
				"orderBy.updated": "آخر تحديث",
				"filterBy.label": "تصفية الجلسات",
				"viewOptions.hideArchived": "إخفاء المؤرشفة",
				"viewOptions.showArchived": "كل المحادثات (إظهار المؤرشفة)",
				"viewOptions.onlyArchived": "المؤرشفة فقط",
				"sessions.expand": "إظهار {n} جلسات إضافية",
				"sessions.collapse": "عرض أقل",
				"empty.none": "لا توجد جلسات بعد",
				"empty.noneArchived": "لا جلسات مؤرشفة بعد",
				"empty.viewOthers": "عرض الجلسات الأخرى",
				"empty.noMatches": "لا توجد نتائج مطابقة",
				"workspace.add": "إضافة مساحة عمل",
				"search.sessions.aria": "البحث في الجلسات",
				"search.placeholder": "ابحث في أسماء الجلسات",
				"search.clear": "مسح البحث",
				"search.results.aria": "نتائج البحث",
				"search.pending": "جارٍ البحث في سجل الجلسات…",
				"search.noMatches": "لا توجد جلسات مطابقة",
				"search.hasMore": "تُعرض أول {n} نتائج. ضيّق نطاق البحث.",
				"menu.addWorkspace": "إضافة مساحة عمل…",
				"picker.loading": "جارٍ تحميل مساحات العمل…",
				"conflict.named": "توجد مساحة عمل باسم «{name}» بالفعل.",
				"folderError.title": "تعذّر فتح المجلد",
				"folderError.retry": "اختر مجددًا",
				"rename": "إعادة تسمية",
				"rename.workspace.title": "إعادة تسمية مساحة العمل",
				"rename.session.title": "إعادة تسمية الجلسة",
				"field.workspaceName": "اسم مساحة العمل",
				"field.sessionName": "اسم الجلسة",
				"delete.workspace": "حذف مساحة العمل",
				"delete.desc": "يزيل هذا «{name}» من قائمة مساحات العمل. سيُحفظ المجلد وسجلات الجلسات. ستظهر جلساتها ضمن غير المجمّعة.",
				"delete.pending": "جارٍ حذف مساحة العمل…",
				"menu.fork": "تفريع الجلسة",
				"menu.archiveSession": "أرشفة الجلسة",
				"menu.unarchiveSession": "إلغاء أرشفة الجلسة",
				"menu.pinSession": "تثبيت الجلسة",
				"menu.unpinSession": "إلغاء تثبيت الجلسة",
				"menu.sessionId": "نسخ معرّف الجلسة",
				"toast.sessionIdCopied": "تم نسخ معرّف الجلسة",
				"toast.sessionIdCopyFailed": "فشل النسخ. حاول مجددًا.",
				"row.archived": "مؤرشفة",
				"row.pinned": "مثبّتة",
				"toast.archivedNotOpenable": "لا يمكن فتح الجلسات المؤرشفة. ألغِ أرشفتها لعرضها.",
				"toast.archived": "تمت أرشفة الجلسة. يمكنك ",
				"toast.stoppedAndArchived": "تم إيقاف الجلسة وأرشفتها. يمكنك ",
				"archive.confirm.title": "إيقاف هذه الجلسة وأرشفتها؟",
				"archive.confirm.desc": "لا تزال هناك أعمال قيد التنفيذ في «{title}». تؤدي الأرشفة إلى إيقافها أولًا؛ يمكنك استعادة الجلسة لاحقًا من مرشح «كل المحادثات (إظهار المؤرشفة)» في الشريط الجانبي، ولن يستأنف العمل المتوقف من تلقاء نفسه.",
				"archive.confirm.activity": "الأعمال التي ستُوقف",
				"archive.confirm.turn": "الدور الجاري",
				"archive.confirm.subagents.one": "{n} وكيل فرعي قيد التشغيل: {names}",
				"archive.confirm.subagents.other": "{n} من الوكلاء الفرعيين قيد التشغيل: {names}",
				"archive.confirm.jobs.one": "{n} مهمة خلفية: {names}",
				"archive.confirm.jobs.other": "{n} من المهام الخلفية: {names}",
				"archive.confirm.schedules.one": "{n} تذكير مجدول: {names}",
				"archive.confirm.schedules.other": "{n} من التذكيرات المجدولة: {names}",
				"archive.confirm.other.one": "{n} عنصر عمل آخر ({kind})",
				"archive.confirm.other.other": "{n} من عناصر العمل الأخرى ({kind})",
				"archive.confirm.listSeparator": "، ",
				"archive.confirm.action": "إيقاف وأرشفة",
				"archive.confirm.pending": "جارٍ الإيقاف والأرشفة…",
				"toast.archivedUndo": "التراجع",
				"toast.archivedOr": " أو ",
				"toast.archivedFilter": "تصفية الجلسات المؤرشفة",
				"toast.pinFailed": "فشل التثبيت. حاول لاحقًا.",
				"toast.unpinFailed": "فشل إلغاء التثبيت. حاول لاحقًا.",
				"toast.createFailed": "فشل إنشاء جلسة جديدة: {message}",
				"toast.forkRequiresOpen": "افتح الجلسة الأصلية لإتمام الترحيل قبل إنشاء فرع.",
				"toast.openForkSource": "فتح الجلسة الأصلية",
				"sessions.count.one": "{n} جلسة",
				"sessions.count.other": "{n} جلسات",
				"actions.workspace.aria": "إجراءات مساحة العمل {name}",
				"actions.session.aria": "إجراءات الجلسة {name}",
				"actions.archive": "أرشفة",
				"actions.unarchive": "إلغاء الأرشفة",
				"actions.pin": "تثبيت",
				"actions.unpin": "إلغاء التثبيت",
				"actions.newSession": "جلسة جديدة",
				"actions.newSession.aria": "جلسة جديدة في {name}",
				"status.running": "قيد التشغيل",
				"status.subagentsRunning.one": "{n} وكيل فرعي قيد التشغيل",
				"status.subagentsRunning.other": "{n} وكلاء فرعيون قيد التشغيل",
				"status.idle": "خامل",
				"status.waitingApproval": "في انتظار الموافقة",
				"status.planReview": "خطة في انتظار المراجعة",
				"status.waitingAnswer": "في انتظار إجابة",
				"status.compact.approval": "موافقة",
				"status.compact.planReview": "مراجعة الخطة",
				"status.compact.answer": "إجابة",
				"status.completed": "مكتملة",
				"hover.created": "أُنشئت {time}",
				"hover.copied": "تم النسخ",
				"date.ymd": "{y}-{m}-{d}",
				"time.now": "الآن",
				"time.minutes": "{n} د",
				"time.hours": "{n} س",
				"time.days": "{n} ي",
				"time.months": "{n} ش",
				"time.years": "{n} سنة",
				"time.ago": "منذ {t}"
			}
		};
		//#endregion
		//#region src/client/index.ts
		/**
		* English is both the locale the UI opens in when the browser names no registered
		* language (and for non-browser runs), and the dictionary consulted after the
		* active locale misses a key. One constant serves both because the shipped
		* `zh`/`en` dictionaries carry identical key sets, so neither direction can
		* leave a key unresolved; the residual case points at English rather than
		* zh because a browser naming no registered language is the reader least
		* likely to read Chinese.
		*/
		const FALLBACK_LOCALE = "en";
		/** Shared namespace for shell-level texts. */
		const COMMON_NS = "common";
		/** Namespace owning this feature's settings-row copy. */
		const SETTINGS_NS = "settings.locale";
		/** The two locales and dictionaries shipped by this package. */
		const BUILT_IN_LOCALE_METADATA = {
			zh: {
				label: "中文",
				fallback: "en"
			},
			en: { label: "English" },
			ar: {
				label: "العربية",
				fallback: "en"
			}
		};
		const BUILT_IN_LOCALES = Object.freeze(LOCALE_IDS.map((id) => Object.freeze({
			id,
			...BUILT_IN_LOCALE_METADATA[id]
		})));
		/** Case-insensitive key for BCP 47-style ids. */
		function localeKey(value) {
			return value.toLowerCase();
		}
		/** Validate and detach a language-pack contribution from its mutable input. */
		function normalizeLanguage(input) {
			if (!LOCALE_ID_PATTERN.test(input.id)) throw new Error(`locale id "${input.id}" is not a BCP 47-style tag`);
			if (input.label.trim() === "") throw new Error("locale label must not be empty");
			if (!LOCALE_ID_PATTERN.test(input.fallback)) throw new Error(`locale fallback "${input.fallback}" is not a BCP 47-style tag`);
			return Object.freeze({
				id: input.id,
				label: input.label,
				fallback: input.fallback
			});
		}
		/**
		* Point `<html lang>` at the active locale, keeping the served document in
		* sync with locale snapshot changes.
		* @param snapshot - current locale state, including the active definition.
		*/
		function syncDocumentLanguage(snapshot) {
			if (typeof document === "undefined") return;
			const language = snapshot.active === "zh" ? "zh-CN" : snapshot.active;
			if (document.documentElement.lang !== language) document.documentElement.lang = language;
		}
		/**
		* Dictionary registry plus locale preference. Lookup walks the active
		* language's declared fallback chain in the entry namespace, then repeats it
		* in the shared common namespace before showing the key itself. Reads go
		* through {@link getLocale}; preferences change only through
		* {@link setLocale}, while language packs extend the catalog through
		* {@link addLanguage}. Continuous sync uses the `locale/change` event or
		* the LocaleFace getSnapshot/subscribe pair installed through
		* `ctx.slots.installLocale`.
		*/
		var LocaleRuntime = class {
			bootstrap;
			dicts = /* @__PURE__ */ new Map();
			bound = /* @__PURE__ */ new Map();
			catalog = /* @__PURE__ */ new Map();
			fallbackChains = /* @__PURE__ */ new Map();
			snapshot;
			listeners = /* @__PURE__ */ new Set();
			ctx;
			host;
			/** Browser-derived locale standing wherever no explicit Host selection does. */
			provisional;
			/** Last explicit selection, including one awaiting an external registration. */
			preference;
			/**
			* @param ctx - owning context (change events are emitted on it; the scope
			* listener is released through ctx.effect on dispose).
			* @param host - durable preference scope owned by the providing plugin;
			* absent compositions (standalone dictionary registries) stay process-local.
			* @param bootstrap - native initialization; absent in ordinary browsers.
			*/
			constructor(ctx, host, bootstrap) {
				this.bootstrap = bootstrap;
				this.ctx = ctx;
				this.host = host;
				for (const locale of BUILT_IN_LOCALES) this.catalog.set(localeKey(locale.id), locale);
				const locales = this.localeList();
				this.provisional = resolveInitialLocale(locales, bootstrap?.languages);
				this.preference = bootstrap?.preference ?? void 0;
				this.snapshot = Object.freeze({
					active: this.resolveActive(),
					locales,
					revision: 0
				});
				if (host !== void 0) {
					ctx.effect(() => host.subscribe(() => {
						this.adopt(host);
					}), "locale: settings scope adoption");
					this.adopt(host);
				}
			}
			/**
			* Read the current immutable locale snapshot.
			* @returns the current snapshot (stable reference until the next change).
			*/
			getLocale() {
				return this.snapshot;
			}
			/**
			* Resolve package text through the active language's declared fallback chain.
			* Plain strings stay verbatim; maps do not consult registered dictionaries.
			* @param text - package text whose locale keys are lowercase and include English.
			* @returns the first available translation, including an empty string.
			*/
			resolveText(text) {
				if (typeof text === "string") return text;
				return this.fallbackChain(this.snapshot.active).reduceRight((resolved, locale) => text[localeKey(locale)] ?? resolved, text.en);
			}
			/**
			* LocaleFace getSnapshot: the current snapshot (carries `revision`; stable
			* reference between changes, uSES-safe).
			* @returns the current snapshot.
			*/
			getSnapshot() {
				return this.snapshot;
			}
			/**
			* LocaleFace subscribe: notified on every snapshot change (locale switch
			* or dictionary registration — registrations bump the revision so already
			* rendered outlets pick up late-arriving dictionaries and locale definitions).
			* @param fn - change callback.
			* @returns unsubscribe.
			*/
			subscribe(fn) {
				this.listeners.add(fn);
				return () => {
					this.listeners.delete(fn);
				};
			}
			/**
			* Switch the active locale — the only user preference write entry.
			*
			* The durable write happens even when the id already matches the active
			* locale, because the active value may be a provisional browser-derived or
			* fallback resolution that nothing has stored yet. Picking the language
			* already on screen is still an explicit choice, and it must survive a
			* different browser sharing the same DSH home. Only the render notification
			* is conditional: republishing an unchanged locale would churn every
			* subscriber for nothing.
			* @param id - a registered locale id; unknown ids throw.
			*/
			setLocale(id) {
				const match = this.catalog.get(localeKey(id));
				if (match === void 0) throw new Error(`locale "${id}" is not registered`);
				this.preference = match.id;
				if (this.snapshot.active !== match.id) this.publish(match.id, true);
				this.host?.set(LOCALE_PREFERENCE_FIELD, match.id);
			}
			/**
			* Add one selectable language to the shared catalog. Its fallback must
			* already be registered, and following fallback definitions must terminate
			* at English. Dictionaries may register before or after this definition.
			* Registration rechecks an unresolved Host preference and the browser's
			* ordered language list. The caller owns the returned disposer; removing an
			* active language falls back without clearing the stored id.
			* @param input - stable id, self-described label, and fallback language id.
			* @returns idempotent disposer removing this exact definition.
			* @throws when fields are malformed, the id is occupied, or the fallback
			* target is unknown or creates a cycle.
			*/
			addLanguage(input) {
				const candidate = normalizeLanguage(input);
				const key = localeKey(candidate.id);
				if (this.catalog.has(key)) throw new Error(`locale "${candidate.id}" is already registered`);
				const fallback = this.catalog.get(localeKey(candidate.fallback));
				if (fallback === void 0) throw new Error(`locale fallback "${candidate.fallback}" is not registered`);
				const language = Object.freeze({
					...candidate,
					fallback: fallback.id
				});
				this.catalog.set(key, language);
				try {
					this.assertFallbackChain(language.id);
				} catch (error) {
					this.catalog.delete(key);
					throw error;
				}
				this.publishCatalog();
				return () => {
					if (this.catalog.get(key) !== language) return;
					this.catalog.delete(key);
					this.publishCatalog();
				};
			}
			/**
			* Adopt the scope's accepted durable selection without writing it back; an
			* absent selection returns to the browser-derived locale.
			* @param host - the constructor-narrowed scope driving this adoption.
			*/
			adopt(host) {
				const section = host.getSnapshot().value;
				if (section === void 0) return;
				this.preference = section.preference;
				const target = this.resolveActive();
				if (this.snapshot.active === target) return;
				this.publish(target, true);
			}
			/** Recompute browser fallback and publish the current catalog. */
			publishCatalog() {
				this.fallbackChains.clear();
				const locales = this.localeList();
				this.provisional = resolveInitialLocale(locales, this.bootstrap?.languages);
				const active = this.resolveActive();
				this.publish(active, active !== this.snapshot.active, locales);
			}
			/** Resolve an explicit preference only while its definition is available. */
			resolveActive() {
				if (this.preference === void 0) return this.provisional;
				return this.catalog.get(localeKey(this.preference))?.id ?? this.provisional;
			}
			/** Snapshot the catalog in registration order. */
			localeList() {
				return Object.freeze([...this.catalog.values()]);
			}
			/** Fail a new definition whose complete fallback path does not reach English. */
			assertFallbackChain(start) {
				const seen = /* @__PURE__ */ new Set();
				let current = this.catalog.get(localeKey(start));
				while (current !== void 0) {
					const key = localeKey(current.id);
					if (seen.has(key)) throw new Error(`locale fallback cycle includes "${current.id}"`);
					seen.add(key);
					if (key === localeKey("en")) return;
					/* v8 ignore next -- English is the only built-in terminal and every
					* language accepted by addLanguage has a required fallback. */
					if (current.fallback === void 0) throw new Error(`locale "${current.id}" fallback chain does not reach "en"`);
					const next = this.catalog.get(localeKey(current.fallback));
					if (next === void 0) throw new Error(`locale fallback "${current.fallback}" is not registered`);
					current = next;
				}
			}
			/** Resolve a lookup chain, falling directly to English across an unload gap. */
			fallbackChain(start) {
				const startKey = localeKey(start);
				const cached = this.fallbackChains.get(startKey);
				if (cached !== void 0) return cached;
				const chain = [];
				const seen = /* @__PURE__ */ new Set();
				let current = this.catalog.get(startKey);
				while (current !== void 0 && !seen.has(localeKey(current.id))) {
					const key = localeKey(current.id);
					seen.add(key);
					chain.push(current.id);
					current = current.fallback === void 0 ? void 0 : this.catalog.get(localeKey(current.fallback));
				}
				if (!seen.has(localeKey("en"))) chain.push("en");
				const resolved = Object.freeze(chain);
				this.fallbackChains.set(startKey, resolved);
				return resolved;
			}
			register(ns, localeOrDicts, dict) {
				const pairs = typeof localeOrDicts === "string" ? [[localeOrDicts, dict]] : Object.entries(localeOrDicts);
				for (const [locale] of pairs) if (!LOCALE_ID_PATTERN.test(locale)) throw new Error(`locale id "${locale}" is not a BCP 47-style tag`);
				let locales = this.dicts.get(ns);
				if (!locales) {
					locales = /* @__PURE__ */ new Map();
					this.dicts.set(ns, locales);
				}
				for (const [locale] of pairs) if (locales.has(localeKey(locale))) throw new Error(`locale namespace "${ns}" already has locale "${locale}"`);
				for (const [locale, entries] of pairs) locales.set(localeKey(locale), entries);
				this.publish(this.snapshot.active, false);
				return () => {
					const owner = this.dicts.get(ns);
					/* v8 ignore next -- defensive: a namespace's locales map is created on
					* first register and never removed, so the disposer always finds it. */
					if (!owner) return;
					let removed = false;
					for (const [locale, entries] of pairs) {
						const key = localeKey(locale);
						if (owner.get(key) === entries) {
							owner.delete(key);
							removed = true;
						}
					}
					if (removed) this.publish(this.snapshot.active, false);
				};
			}
			bind(ns) {
				let t = this.bound.get(ns);
				if (!t) {
					t = (key, params) => this.translate(ns, key, params);
					this.bound.set(ns, t);
					return t;
				}
				return t;
			}
			translate(ns, key, params) {
				const chain = this.fallbackChain(this.snapshot.active);
				const template = this.lookup(ns, key, chain) ?? (ns !== "common" ? this.lookup("common", key, chain) : void 0) ?? key;
				if (!params) return template;
				return template.replace(/\{(\w+)\}/g, (match, name) => name in params ? String(params[name]) : match);
			}
			lookup(ns, key, chain) {
				const locales = this.dicts.get(ns);
				for (const locale of chain) {
					const value = locales?.get(localeKey(locale))?.[key];
					if (value !== void 0) return value;
				}
			}
			/**
			* Advance the snapshot revision and notify LocaleFace subscribers (render
			* refresh). Only an active-locale switch additionally emits
			* `locale/change` — dictionary registrations stay off the event so
			* registration-heavy boot cannot storm event listeners (which may
			* re-register slots in response).
			*/
			publish(active, localeChanged, locales = this.snapshot.locales) {
				this.snapshot = Object.freeze({
					active,
					locales,
					revision: this.snapshot.revision + 1
				});
				if (localeChanged) this.ctx.emit("locale/change", this.snapshot);
				for (const fn of [...this.listeners]) try {
					fn();
				} catch (error) {
					console.error("locale subscriber crashed:", error);
				}
			}
		};
		/**
		* The browser's own language wins over {@link FALLBACK_LOCALE}; an explicit
		* Host preference may replace this provisional value after plugin activation.
		*/
		function resolveInitialLocale(locales, languages) {
			return detectBrowserLocale(locales, languages) ?? "en";
		}
		/**
		* The first registered locale the browser asks for. Each browser tag first
		* matches a locale id exactly, then its primary subtag, so an exact regional
		* registration wins before a language-wide fallback.
		* `window` is the browser test, not `navigator`: Node exposes a global
		* `navigator` reporting the machine's own language, which must not decide the
		* locale for non-browser runs. `navigator.language` trails the ordered
		* `languages` list and covers hosts exposing only the single tag.
		* @param locales - definitions currently available to the browser.
		* @param languages - native system language order, when supplied by a shell.
		* @returns the first matching locale id, or undefined.
		*/
		function detectBrowserLocale(locales, languages) {
			if (languages === void 0) {
				if (typeof window === "undefined") return void 0;
				languages = [...navigator.languages ?? [], navigator.language];
			}
			for (const tag of languages) {
				const requested = localeKey(tag);
				const exact = locales.find((locale) => localeKey(locale.id) === requested);
				if (exact !== void 0) return exact.id;
				const primary = requested.split("-")[0];
				const match = locales.find((locale) => localeKey(locale.id).split("-")[0] === primary);
				if (match !== void 0) return match.id;
			}
		}
		/** Required services: slot registration plus the settings transport. */
		const inject = [
			"slots",
			"remote",
			"configForms"
		];
		/**
		* Client plugin body: provide the locale service with base dictionaries and
		* register the feature-owned Language preference row into the General
		* section's item slot (a feature owns its settings surface).
		* @param ctx - client cordis context.
		* @returns resolves after native language initialization and plugin registration.
		*/
		async function apply(ctx) {
			const bridge = globalThis.__DSH_LOCALE__;
			let bootstrap;
			if (bridge !== void 0) {
				let value;
				try {
					value = await bridge.read();
				} catch (error) {
					if (ctx.fiber.uid === null) return;
					throw error;
				}
				if (ctx.fiber.uid === null) return;
				bootstrap = parseLocaleBootstrap(value);
			}
			const locale = new LocaleRuntime(ctx, ctx.configForms.get(LOCALE_SETTINGS_NAMESPACE), bootstrap);
			locale.register(COMMON_NS, {
				zh: zh$1,
				en: en$1,
				ar: ar$1
			});
			locale.register(SETTINGS_NS, {
				zh,
				en,
				ar
			});
			const arPacks = { ...AR_PACK };
			for (const [ns, dict] of Object.entries(AR_EXTRA)) arPacks[ns] = {
				...arPacks[ns] ?? {},
				...dict
			};
			arPacks.chat = {
				...arPacks.chat ?? {},
				...AR_CHAT
			};
			for (const [ns, dict] of Object.entries(arPacks)) locale.register(ns, "ar", dict);
			ctx.provide("locale", locale);
			if (bridge !== void 0) {
				ctx.on("locale/change", (snapshot) => {
					bridge.onChange(snapshot.active);
				});
				bridge.onChange(locale.getSnapshot().active);
			}
			ctx.slots.installLocale(locale);
			const store = createLanguageRowStore();
			let bound;
			const sync = () => {
				const snapshot = locale.getSnapshot();
				syncDocumentLanguage(snapshot);
				bound?.sync(snapshot.active, snapshot.locales.map((l) => ({
					id: l.id,
					label: l.label
				})), snapshot.revision);
			};
			ctx.effect(() => locale.subscribe(sync), "locale: language row and document synchronization");
			sync();
			const injected = (actions) => {
				bound = actions;
				sync();
				return { setLocale: (id) => {
					locale.setLocale(id);
				} };
			};
			ctx.slots.inject("settings.general.item", () => ctx.slots.register({
				name: "settings.general.item",
				id: "language",
				order: 0,
				store,
				locale: SETTINGS_NS,
				inject: injected
			}, LanguageRow));
		}
		//#endregion
		exports.COMMON_NS = COMMON_NS;
		exports.FALLBACK_LOCALE = FALLBACK_LOCALE;
		exports.LocaleRuntime = LocaleRuntime;
		exports.SETTINGS_NS = SETTINGS_NS;
		exports.apply = apply;
		exports.inject = inject;
		return module.exports;
	}
});

//# sourceMappingURL=client.js.map