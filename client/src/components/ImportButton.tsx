import { useRef } from 'react';
import { IMPORT_EXTENSIONS } from '../shared';

interface Props {
  importing: boolean;
  onFile: (file: File) => void;
}

/** A normal button that opens a hidden file picker. */
export function ImportButton({ importing, onFile }: Props) {
  const input = useRef<HTMLInputElement>(null);

  return (
    <>
      <button
        type="button"
        className="btn"
        onClick={() => input.current?.click()}
        disabled={importing}
        aria-describedby="import-help"
      >
        {importing ? 'Importing…' : 'Import file'}
      </button>
      <input
        ref={input}
        type="file"
        accept={IMPORT_EXTENSIONS.join(',')}
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = ''; // so picking the same file again still fires onChange
          if (file) onFile(file);
        }}
      />
    </>
  );
}
