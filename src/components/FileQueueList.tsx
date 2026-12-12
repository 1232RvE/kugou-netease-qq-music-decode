import React from "react";
import { AnimatePresence } from "framer-motion";
import { FileItem } from "../lib/springs";
import { FileQueueItem } from "./FileQueueItem";

interface FileQueueListProps {
  items: FileItem[];
  onRemove: (id: string) => void;
  onReveal: (outputPath: string) => void;
}

export const FileQueueList: React.FC<FileQueueListProps> = ({
  items,
  onRemove,
  onReveal,
}) => {
  return (
    <div className="glass-scroll relative z-10 mx-5 mb-3 flex-1 overflow-y-auto pr-1">
      <div className="flex flex-col gap-2.5 pb-2">
        <AnimatePresence mode="popLayout">
          {items.map((item) => (
            <FileQueueItem
              key={item.id}
              item={item}
              onRemove={onRemove}
              onReveal={onReveal}
            />
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
};
