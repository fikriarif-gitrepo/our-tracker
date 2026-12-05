/* Our Daily Tracker – Firebase connection (loaded as an ES module).
   Exposes window.FB and fires 'fb-ready' (or 'fb-error'). Skipped in demo mode. */
/* Firebase SDK – loaded only when a real config is pasted above */
if(!window.TRACKER_DEMO){
  const B='https://www.gstatic.com/firebasejs/10.12.2/';
  try{
    const [{initializeApp},A,F]=await Promise.all([import(B+'firebase-app.js'),import(B+'firebase-auth.js'),import(B+'firebase-firestore.js')]);
    const app=initializeApp(window.FIREBASE_CONFIG);
    const auth=A.getAuth(app);
    let db;
    try{db=F.initializeFirestore(app,{localCache:F.persistentLocalCache({tabManager:F.persistentMultipleTabManager()})})}
    catch(e){db=F.getFirestore(app)}
    const provider=new A.GoogleAuthProvider(); provider.setCustomParameters({prompt:'select_account'});
    window.FB={auth,db,A,F,
      col:n=>F.collection(db,'households','main',n),
      settingsRef:()=>F.doc(db,'households','main','meta','settings'),
      // Pop-up only: the redirect fallback fails in Safari / in-app browsers ("missing initial state").
      login:()=>A.signInWithPopup(auth,provider),
      logout:()=>A.signOut(auth),
      ts:()=>F.serverTimestamp(),
      email:()=>auth.currentUser?auth.currentUser.email:''};
    A.getRedirectResult(auth).catch(e=>console.warn(e));
    window.dispatchEvent(new Event('fb-ready'));
  }catch(e){console.error(e);window.dispatchEvent(new CustomEvent('fb-error',{detail:e}))}
}
