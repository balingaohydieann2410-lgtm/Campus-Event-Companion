const firebaseConfig = {
  apiKey: 'AIzaSyC0Mi16SQjzkbDRrPNDAGeNrqd0pJjenP4',
  authDomain: 'campus-event-companion-fbc78.firebaseapp.com',
  projectId: 'campus-event-companion-fbc78',
  storageBucket: 'campus-event-companion-fbc78.firebasestorage.app',
  messagingSenderId: '1061978603329',
  appId: '1:1061978603329:web:74c20b81c9993870a92bc0',
};

const SDK = 'https://www.gstatic.com/firebasejs/13.4.0/';

(async () => {
  try {
    const [appSdk, authSdk, storeSdk] = await Promise.all([
      import(SDK + 'firebase-app.js'),
      import(SDK + 'firebase-auth.js'),
      import(SDK + 'firebase-firestore.js'),
    ]);

    const app = appSdk.initializeApp(firebaseConfig);
    const auth = authSdk.getAuth(app);
    const db = storeSdk.getFirestore(app);

    const clean = (data) => JSON.parse(JSON.stringify(data));
    const ref = (collection, id) => storeSdk.doc(db, collection, id);
    const person = (user) => (user ? { uid: user.uid, email: (user.email || '').toLowerCase(), verified: Boolean(user.emailVerified) } : null);

    window.FB = {
      name: 'firebase',

      onAuth: (callback) => authSdk.onAuthStateChanged(auth, (user) => callback(person(user))),
      signIn: async (email, password) => person((await authSdk.signInWithEmailAndPassword(auth, email, password)).user),
      signUp: async (email, password) => person((await authSdk.createUserWithEmailAndPassword(auth, email, password)).user),
      signOut: () => authSdk.signOut(auth),
      deleteUser: () => authSdk.deleteUser(auth.currentUser),
      sendVerification: () => authSdk.sendEmailVerification(auth.currentUser),
      sendReset: (email) => authSdk.sendPasswordResetEmail(auth, email),
      changePassword: async (oldPassword, newPassword) => {
        const user = auth.currentUser;
        const credential = authSdk.EmailAuthProvider.credential(user.email, oldPassword);
        await authSdk.reauthenticateWithCredential(user, credential);
        await authSdk.updatePassword(user, newPassword);
      },

      get: async (collection, id) => {
        const snapshot = await storeSdk.getDoc(ref(collection, id));
        return snapshot.exists() ? { id: snapshot.id, ...snapshot.data() } : null;
      },
      set: (collection, id, data) => storeSdk.setDoc(ref(collection, id), clean(data)),
      update: (collection, id, patch) => storeSdk.updateDoc(ref(collection, id), clean(patch)),
      remove: (collection, id) => storeSdk.deleteDoc(ref(collection, id)),
      batch: async (operations) => {
        for (let start = 0; start < operations.length; start += 400) {
          const batch = storeSdk.writeBatch(db);
          operations.slice(start, start + 400).forEach(({ collection, id, data }) => {
            batch.set(ref(collection, id), clean(data));
          });
          await batch.commit();
        }
      },
      listen: (collection, callback, onError) => storeSdk.onSnapshot(
        storeSdk.collection(db, collection),
        (snapshot) => callback(snapshot.docs.map((item) => ({ id: item.id, ...item.data() }))),
        (error) => { if (onError) onError(error); }
      ),
    };

    window.dispatchEvent(new Event('fb-ready'));
  } catch (error) {
    console.error('Firebase failed to start', error);
    window.FB_ERROR = true;
    window.dispatchEvent(new Event('fb-failed'));
  }
})();
