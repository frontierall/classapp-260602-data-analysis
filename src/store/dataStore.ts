import { create } from "zustand";
import { ParsedData } from "@/types";

interface DataStore {
  data: ParsedData | null;
  cleanedData: ParsedData | null;
  setData: (data: ParsedData) => void;
  clearData: () => void;
  setCleanedData: (data: ParsedData) => void;
  clearCleanedData: () => void;
}

export const useDataStore = create<DataStore>((set) => ({
  data: null,
  cleanedData: null,
  setData: (data) => set({ data }),
  clearData: () => set({ data: null, cleanedData: null }),
  setCleanedData: (cleanedData) => set({ cleanedData }),
  clearCleanedData: () => set({ cleanedData: null }),
}));
