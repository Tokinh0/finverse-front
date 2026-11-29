import { useState } from "react";
import { Button, Form } from "react-bootstrap";
import { transactionsApi } from "../../api";
import { useI18n } from "../../i18n/context";
import type { Transaction } from "../../types";

interface Props {
  transaction: Transaction;
  onSaved: (transaction: Transaction) => void;
}

/** The owner's note on one transaction ("what was this?"), shown and edited in place. */
export default function TransactionMemo({ transaction, onSaved }: Props) {
  const tx = useI18n().t.transactions;
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(transaction.memo ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  const save = async () => {
    setBusy(true);
    setError(false);
    try {
      onSaved(await transactionsApi.updateMemo(transaction.id, text.trim()));
      setEditing(false);
    } catch (err) {
      console.error(err);
      setError(true);
    } finally {
      setBusy(false);
    }
  };

  if (editing) {
    return (
      <div className="mt-1">
        <Form.Control
          as="textarea"
          rows={2}
          size="sm"
          aria-label={tx.memo}
          placeholder={tx.memoPlaceholder}
          value={text}
          autoFocus
          onChange={(e) => setText(e.target.value)}
        />
        {error && <div className="small text-danger">{tx.memoError}</div>}
        <div className="d-flex gap-2 mt-1">
          <Button size="sm" disabled={busy} onClick={save}>
            {tx.saveMemo}
          </Button>
          <Button
            size="sm"
            variant="link"
            className="p-0"
            onClick={() => {
              setText(transaction.memo ?? "");
              setEditing(false);
            }}
          >
            {tx.cancelMemo}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="small">
      {transaction.memo && (
        <span className="fst-italic me-2" aria-label={tx.memo}>
          “{transaction.memo}”
        </span>
      )}
      <Button size="sm" variant="link" className="p-0 align-baseline" onClick={() => setEditing(true)}>
        {transaction.memo ? tx.editMemo : tx.addMemo}
      </Button>
    </div>
  );
}
