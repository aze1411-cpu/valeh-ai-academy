const params = new URLSearchParams(location.hash.slice(1));
history.replaceState(null,"",location.pathname);
window.opener?.postMessage({state:params.get("state"),access_token:params.get("access_token"),scope:params.get("scope")},location.origin);
window.close();
