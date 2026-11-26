import { addDoc, updateDoc, deleteDoc, doc, collection } from 'firebase/firestore';
import { db } from '../../common/config/firebase';
import { periodeDari } from '../../common/utils/periode';

export const addPointLog = (teacherId, data) =>
    addDoc(collection(db, 'point_logs'), { ...data, ...periodeDari(data.date), teacherId });

export const updatePointLog = (id, data) =>
    updateDoc(doc(db, 'point_logs', id), data.date ? { ...data, ...periodeDari(data.date) } : data);

export const deletePointLog = (id) =>
    deleteDoc(doc(db, 'point_logs', id));
