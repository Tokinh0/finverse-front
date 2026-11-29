import { useCallback, useEffect, useState } from "react";
import { Alert, Badge, Button, Card, Col, Container, Form, ListGroup, Row, Table } from "react-bootstrap";
import { Link, useNavigate, useParams } from "react-router-dom";
import { businessesApi, categoriesApi } from "../api";
import ConfirmDialog from "../components/categorization/ConfirmDialog";
import { ErrorMessage, Loading } from "../components/LoadingState";
import { useI18n } from "../i18n/context";
import type { Business, BusinessDetail as Detail, Category } from "../types";
import { formatIsoDate, formatMonth } from "../utils/dates";
import { formatCurrency } from "../utils/formatter";
import { formatDocument } from "../utils/transactionDetails";

interface Props {
  showTotals: boolean;
}

interface FormState {
  name: string;
  notes: string;
  defaultSubcategoryId: string;
}

const formOf = (business: Detail): FormState => ({
  name: business.name,
  notes: business.notes ?? "",
  defaultSubcategoryId: business.default_subcategory ? String(business.default_subcategory.id) : "",
});

export default function BusinessDetail({ showTotals }: Props) {
  const { id } = useParams();
  const navigate = useNavigate();
  const { t } = useI18n();
  const b = t.businesses;
  const [business, setBusiness] = useState<Detail | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [form, setForm] = useState<FormState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [mergeQuery, setMergeQuery] = useState("");
  const [mergeResults, setMergeResults] = useState<Business[]>([]);
  const [mergeCandidate, setMergeCandidate] = useState<Business | null>(null);

  const show = useCallback((detail: Detail) => {
    setBusiness(detail);
    setForm(formOf(detail));
  }, []);

  useEffect(() => {
    setError(null);
    businessesApi
      .get(Number(id))
      .then(show)
      .catch((err) => {
        console.error(err);
        setError(b.loadError);
      });
  }, [id, show, b.loadError]);

  useEffect(() => {
    categoriesApi
      .list()
      .then(setCategories)
      .catch((err) => console.error(err));
  }, []);

  useEffect(() => {
    const query = mergeQuery.trim();
    if (query.length < 2) {
      setMergeResults([]);
      return;
    }
    const timer = setTimeout(() => {
      businessesApi
        .list({ q: query, per_page: 8 })
        .then((page) => setMergeResults(page.businesses.filter((other) => other.id !== Number(id))))
        .catch((err) => console.error(err));
    }, 300);
    return () => clearTimeout(timer);
  }, [mergeQuery, id]);

  if (error) return <ErrorMessage message={error} />;
  if (!business || !form) return <Loading />;

  const original = formOf(business);
  const dirty = (Object.keys(form) as (keyof FormState)[]).some((key) => form[key] !== original[key]);
  const money = (value: number) => (showTotals ? formatCurrency(value) : t.common.hiddenAmount);
  const { stats } = business;

  const save = async () => {
    setSaving(true);
    setNotice(null);
    try {
      const result = await businessesApi.update(business.id, {
        name: form.name.trim(),
        notes: form.notes,
        default_subcategory_id: form.defaultSubcategoryId ? Number(form.defaultSubcategoryId) : "",
      });
      show(result.business);
      setNotice(b.saved(result.updated_count));
    } catch (err) {
      console.error(err);
      setNotice(b.actionError);
    } finally {
      setSaving(false);
    }
  };

  const split = async (aliasId: number, label: string) => {
    setNotice(null);
    try {
      await businessesApi.splitAlias(aliasId);
      show(await businessesApi.get(business.id));
      setNotice(b.splitDone(label));
    } catch (err) {
      console.error(err);
      setNotice(b.actionError);
    }
  };

  const months = business.monthly.filter((m) => m.count > 0);

  return (
    <Container className="py-3">
      <Link to="/businesses" className="small">
        ← {b.back}
      </Link>
      <h1 className="h3 mt-2 d-flex flex-wrap align-items-center gap-2">
        {business.name}
        <Badge bg="light" text="dark" className="border fw-normal fs-6">
          {b.kinds[business.kind]}
        </Badge>
      </h1>
      {notice && (
        <Alert variant="info" dismissible onClose={() => setNotice(null)}>
          {notice}
        </Alert>
      )}

      <Row className="g-3 mb-4" as="dl">
        {[
          [b.stats.transactions, String(stats.transactions_count)],
          [b.stats.spent, money(stats.spent)],
          [b.stats.received, money(stats.received)],
          [
            b.stats.period,
            stats.first_date && stats.last_date ? b.period(formatIsoDate(stats.first_date), formatIsoDate(stats.last_date)) : "",
          ],
        ].map(([label, value]) => (
          <Col key={label} xs={6} md={3}>
            <dt className="small text-muted fw-normal">{label}</dt>
            <dd className="fs-5 mb-0" style={{ fontVariantNumeric: "tabular-nums" }}>
              {value}
            </dd>
          </Col>
        ))}
      </Row>
      <Link to={`/transactions?business_id=${business.id}`} className="btn btn-outline-primary btn-sm mb-4">
        {b.seeTransactions}
      </Link>

      <Row className="g-4">
        <Col lg={6}>
          <Card>
            <Card.Body>
              <h2 className="h5">{b.about}</h2>
              <Form.Group className="mb-3" controlId="business-name">
                <Form.Label>{b.name}</Form.Label>
                <Form.Control value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </Form.Group>
              <Form.Group className="mb-3" controlId="business-notes">
                <Form.Label>{b.notes}</Form.Label>
                <Form.Control as="textarea" rows={3} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
                <Form.Text>{b.notesHelp}</Form.Text>
              </Form.Group>
              <Form.Group className="mb-3" controlId="business-default">
                <Form.Label>{b.defaultSubcategory}</Form.Label>
                <Form.Select value={form.defaultSubcategoryId} onChange={(e) => setForm({ ...form, defaultSubcategoryId: e.target.value })}>
                  <option value="">{b.noDefault}</option>
                  {categories.map((category) => (
                    <optgroup key={category.id} label={category.name}>
                      {category.subcategories.map((sub) => (
                        <option key={sub.id} value={sub.id}>
                          {sub.name}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </Form.Select>
                <Form.Text>{b.defaultHelp}</Form.Text>
              </Form.Group>
              <Button disabled={!dirty || saving || !form.name.trim()} onClick={save}>
                {saving ? b.saving : b.save}
              </Button>
            </Card.Body>
          </Card>
        </Col>

        <Col lg={6}>
          <Card className="mb-4">
            <Card.Body>
              <h2 className="h5">{b.names}</h2>
              <p className="small text-muted">{b.namesHelp}</p>
              <ListGroup variant="flush">
                {business.aliases.map((a) => (
                  <ListGroup.Item key={a.id} className="d-flex align-items-center gap-2 px-0">
                    <span className="me-auto text-break">
                      {a.label} <span className="small text-muted">· {b.sources[a.source]}</span>
                    </span>
                    {business.aliases.length > 1 && (
                      <Button size="sm" variant="outline-secondary" onClick={() => split(a.id, a.label)}>
                        {b.split}
                      </Button>
                    )}
                  </ListGroup.Item>
                ))}
              </ListGroup>
            </Card.Body>
          </Card>

          {business.locations.length > 0 && (
            <Card className="mb-4">
              <Card.Body>
                <h2 className="h5">{b.locations}</h2>
                <p className="small text-muted">{b.locationsHelp}</p>
                <ul className="mb-0">
                  {business.locations.map((l) => (
                    <li key={l.id}>{formatDocument(l.cnpj, "cnpj")}</li>
                  ))}
                </ul>
              </Card.Body>
            </Card>
          )}

          <Card>
            <Card.Body>
              <h2 className="h5">{b.mergeWith}</h2>
              <Form.Control
                aria-label={b.mergeSearch}
                placeholder={b.mergeSearch}
                value={mergeQuery}
                onChange={(e) => setMergeQuery(e.target.value)}
              />
              {mergeResults.length > 0 && (
                <ListGroup className="mt-2">
                  {mergeResults.map((other) => (
                    <ListGroup.Item key={other.id} className="d-flex align-items-center gap-2">
                      <span className="me-auto">
                        {other.name} <span className="small text-muted">· {t.common.transactions(other.stats.transactions_count)}</span>
                      </span>
                      <Button size="sm" onClick={() => setMergeCandidate(other)}>
                        {b.merge}
                      </Button>
                    </ListGroup.Item>
                  ))}
                </ListGroup>
              )}
            </Card.Body>
          </Card>
        </Col>
      </Row>

      <Row className="g-4 mt-1">
        <Col lg={6}>
          <h2 className="h5">{b.byMonth}</h2>
          {months.length === 0 ? (
            <p className="text-muted">{b.noSpending}</p>
          ) : (
            <Table size="sm">
              <tbody>
                {months.map((m) => (
                  <tr key={m.month}>
                    <td>{formatMonth(m.month)}</td>
                    <td className="text-end text-muted">{t.common.transactions(m.count)}</td>
                    <td className="text-end" style={{ fontVariantNumeric: "tabular-nums" }}>
                      {money(m.spent)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </Col>
        <Col lg={6}>
          <h2 className="h5">{b.bySubcategory}</h2>
          <Table size="sm">
            <tbody>
              {business.subcategories.map((s) => (
                <tr key={s.id}>
                  <td>
                    <span className="d-inline-block rounded-circle me-2" style={{ width: 10, height: 10, background: s.color_code || "#adb5bd" }} />
                    {s.category_name} / {s.name}
                  </td>
                  <td className="text-end text-muted">{t.common.transactions(s.count)}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Col>
      </Row>

      {mergeCandidate && (
        <ConfirmDialog
          title={b.mergeWith}
          body={b.mergeConfirm(mergeCandidate.name)}
          confirmLabel={b.merge}
          onHide={() => setMergeCandidate(null)}
          onConfirm={async () => {
            const merged = await businessesApi.merge(business.id, mergeCandidate.id);
            setMergeCandidate(null);
            setMergeQuery("");
            show(merged);
            setNotice(b.merged(mergeCandidate.name, merged.name));
            navigate(`/businesses/${merged.id}`, { replace: true });
          }}
        />
      )}
    </Container>
  );
}
