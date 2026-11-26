import { addDoc, updateDoc, deleteDoc, doc, serverTimestamp } from 'firebase/firestore';
import { db, getCollectionRef } from '../../common/config/firebase';
import { COLLECTION_PATHS } from '../../common/utils/constants';
import { periodeDari } from '../../common/utils/periode';

export const addJournal = (teacherId, data) =>
    addDoc(getCollectionRef(COLLECTION_PATHS.journals), { ...data, ...periodeDari(data.date), teacherId, createdAt: serverTimestamp(), createdAtMs: Date.now() });

export const updateJournal = (id, data) =>
    updateDoc(doc(db, COLLECTION_PATHS.journals, id), data.date ? { ...data, ...periodeDari(data.date) } : data);

export const deleteJournal = (id) =>
    deleteDoc(doc(db, COLLECTION_PATHS.journals, id));
