// Moves saved progress between web addresses. Progress lives in this browser's
// localStorage, which does not follow a site to a new address. The file is encrypted
// with a one-time code (PBKDF2 + AES-GCM), so a copy left in Downloads shows nothing.
var MOVE_PREFIXES = ['shsat:', 'shg:', 'isee:'];
var CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   // 32, no 0/O/1/I

function savedKeys(){
  return Object.keys(localStorage).filter(function(k){ return MOVE_PREFIXES.some(function(p){ return k.indexOf(p) === 0; }); });
}
function newCode(){
  var b = crypto.getRandomValues(new Uint8Array(12));
  return Array.from(b, function(x){ return CODE_CHARS[x & 31]; }).join('').replace(/(....)(?=.)/g, '$1-');
}
function b64(u8){ var s = ''; for (var i = 0; i < u8.length; i += 32768) s += String.fromCharCode.apply(null, u8.subarray(i, i + 32768)); return btoa(s); }
function unb64(s){ return Uint8Array.from(atob(s), function(c){ return c.charCodeAt(0); }); }
async function codeKey(code, salt){
  var clean = new TextEncoder().encode(code.toUpperCase().replace(/[^A-Z0-9]/g, ''));
  var base = await crypto.subtle.importKey('raw', clean, 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: salt, iterations: 600000 }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function packProgress(code){
  var data = {}; savedKeys().forEach(function(k){ data[k] = localStorage.getItem(k); });
  var salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  var sealed = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, await codeKey(code, salt), new TextEncoder().encode(JSON.stringify(data)));
  return JSON.stringify({ kind: 'practice-progress', v: 1, salt: b64(salt), iv: b64(iv), data: b64(new Uint8Array(sealed)) });
}
// Returns { key: value }, or throws when the file or the code is wrong.
async function openProgress(text, code){
  var f = JSON.parse(text);
  if (f.kind !== 'practice-progress') throw new Error('not a progress file');
  var plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(f.iv) }, await codeKey(code, unb64(f.salt)), unb64(f.data));
  return JSON.parse(new TextDecoder().decode(plain));
}
// Replaces this browser's saved progress. Puts the old progress back if it does not fit.
function restoreProgress(data){
  var keys = Object.keys(data).filter(function(k){ return MOVE_PREFIXES.some(function(p){ return k.indexOf(p) === 0; }); });
  var before = {}; savedKeys().forEach(function(k){ before[k] = localStorage.getItem(k); });
  try {
    savedKeys().forEach(function(k){ localStorage.removeItem(k); });
    keys.forEach(function(k){ localStorage.setItem(k, data[k]); });
  } catch (e) {
    savedKeys().forEach(function(k){ localStorage.removeItem(k); });
    Object.keys(before).forEach(function(k){ localStorage.setItem(k, before[k]); });
    throw e;
  }
  return keys.length;
}
