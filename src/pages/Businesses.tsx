import { useCallback, useEffect, useMemo, useState } from "react";
import { Alert, Badge, Button, Card, Col, Container, Form, Row, Table } from "react-bootstrap";
import { Link, useSearchParams } from "react-router-dom";
import { businessesApi } from "../api";
import { ErrorMessage, Loading } from "../components/LoadingState";
import { useI18n } from "../i18n/context";
import type { Business, BusinessesPage, BusinessMergeSuggestion, BusinessSort } from "../types";
import { formatIsoDate } from "../utils/dates";
import { formatCurrency } from "../utils/formatter";
import { BUSINESS_SORTS, isBusinessSort } from "../utils/businesses";

interface Props {
  showTotals: boolean;
}

const PER_PAGE = 50;
const SUGGESTIONS_SHOWN = 5;

export default function Businesses({ showTotals }: Props) {
  const { t } = useI18n();
  const b = t.businesses;
  const [searchParams, setSearchParams] = useSearchParams();
  const [searchText, setSearchText] = useState(searchParams.get("q") ?? "");
  const [data, setData] = useState<BusinessesPage | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<BusinessMergeSuggestion[]>([]);
  const [showAllSuggestions, setShowAllSuggestions] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const params = useMemo(() => {
    const sort = searchParams.get("sort");
    return {
      q: searchParams.get("q") ?? undefined,
      kind: searchParams.get("kind") ?? undefined,
      sort: isBusinessSort(sort) ? sort : undefined,
      page: Number(searchParams.get("page")) || 1,
      per_page: PER_PAGE,
    };
  }, [searchParams]);

  const update = useCallback(
    (changes: Record<string, string>) =>
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        Object.entries(changes).forEach(([key, value]) => (value ? next.set(key, value) : next.delete(key)));
        if (!("page" in changes)) next.delete("page");
        return next;
      }),
    [setSearchParams],
  );

  const load = useCallback(() => {
    setError(null);
    businessesApi
      .list(params)
      .then(setData)
      .catch((err) => {
        console.error(err);
        setError(b.loadError);
      });
  }, [params, b.loadError]);

  const loadSuggestions = useCallback(() => {
    businessesApi
      .mergeSuggestions()
      .then(setSuggestions)
      .catch((err) => console.error(err));
  }, []);

  useEffect(load, [load]);
  useEffect(loadSuggestions, [loadSuggestions]);

  useEffect(() => {
    if (searchText === (searchParams.get("q") ?? "")) return;
    const timer = setTimeout(() => update({ q: searchText.trim() }), 300);
    return () => clearTimeout(timer);
  }, [searchText, searchParams, update]);

  const act = async (action: () => Promise<unknown>, message: string) => {
    setBusy(true);
    setNotice(null);
    try {
      await action();
      setNotice(message);
      load();
      loadSuggestions();
    } catch (err) {
      console.error(err);
      setNotice(b.actionError);
    } finally {
      setBusy(false);
    }
  };

  const merge = (s: BusinessMergeSuggestion) =>
    act(() => businessesApi.merge(s.target.id, s.other.id), b.merged(s.other.name, s.target.name));
  const reject = (s: BusinessMergeSuggestion) => act(() => businessesApi.rejectMerge(s.alias_keys), "");

  if (error) return <ErrorMessage message={error} />;
  if (!data) return <Loading />;

  const totalPages = Math.max(1, Math.ceil(data.meta.total_count / data.meta.per_page));
  const page = data.meta.page;
  const filtered = Boolean(params.q || params.kind);
  const shownSuggestions = showAllSuggestions ? suggestions : suggestions.slice(0, SUGGESTIONS_SHOWN);

  return (
    <Container className="py-3">
      <h1 className="h3">{b.title}</h1>
      <p className="text-muted">{b.intro}</p>
      {notice && (
        <Alert variant="info" dismissible onClose={() => setNotice(null)}>
          {notice}
        </Alert>
      )}

      {suggestions.length > 0 && (
        <Card className="mb-4" as="section" aria-labelledby="merge-suggestions-title">
          <Card.Body>
            <h2 id="merge-suggestions-title" className="h5">
              {b.suggestionsTitle(suggestions.length)}
            </h2>
            <p className="text-muted small">{b.suggestionsIntro}</p>
            <ul className="list-unstyled mb-0">
              {shownSuggestions.map((s) => (
                <li key={`${s.target.id}-${s.other.id}`} className="border-top py-2 d-flex flex-wrap align-items-center gap-2" data-testid="merge-suggestion">
                  <div className="me-auto">
                    <div>
                      <Link to={`/businesses/${s.target.id}`}>{s.target.name}</Link>
                      <span className="text-muted"> · {t.common.transactions(s.target.stats.transactions_count)}</span>
                    </div>
                    <div>
                      <Link to={`/businesses/${s.other.id}`}>{s.other.name}</Link>
                      <span className="text-muted"> · {t.common.transactions(s.other.stats.transactions_count)}</span>
                    </div>
                    <div className="small text-muted">
                      {s.reason === "same_name" ? b.sameName : b.namePrefix} · {b.mergeInto(s.other.name, s.target.name)}
                    </div>
                  </div>
                  <Button size="sm" variant="primary" disabled={busy} onClick={() => merge(s)}>
                    {b.merge}
                  </Button>
                  <Button size="sm" variant="outline-secondary" disabled={busy} onClick={() => reject(s)}>
                    {b.notTheSame}
                  </Button>
                </li>
              ))}
            </ul>
            {suggestions.length > SUGGESTIONS_SHOWN && (
              <Button variant="link" className="p-0 mt-2" onClick={() => setShowAllSuggestions((v) => !v)}>
                {showAllSuggestions ? b.showFewer : b.showAll(suggestions.length)}
              </Button>
            )}
          </Card.Body>
        </Card>
      )}

      <Row className="g-2 mb-3 align-items-end">
        <Col md={5}>
          <Form.Group controlId="business-search">
            <Form.Label>{b.search}</Form.Label>
            <Form.Control value={searchText} placeholder={b.searchPlaceholder} onChange={(e) => setSearchText(e.target.value)} />
          </Form.Group>
        </Col>
        <Col md={3}>
          <Form.Group controlId="business-kind">
            <Form.Label>{b.kind}</Form.Label>
            <Form.Select value={params.kind ?? ""} onChange={(e) => update({ kind: e.target.value })}>
              <option value="">{b.allKinds}</option>
              {Object.entries(b.kinds).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </Form.Select>
          </Form.Group>
        </Col>
        <Col md={4}>
          <Form.Group controlId="business-sort">
            <Form.Label>{b.sortBy}</Form.Label>
            <Form.Select value={data.meta.sort} onChange={(e) => update({ sort: e.target.value === "spent_desc" ? "" : e.target.value })}>
              {BUSINESS_SORTS.map((sort: BusinessSort) => (
                <option key={sort} value={sort}>
                  {b.sorts[sort]}
                </option>
              ))}
            </Form.Select>
          </Form.Group>
        </Col>
      </Row>

      <p className="text-muted small" data-testid="businesses-count">
        {b.count(data.meta.total_count)}
      </p>
      <div className="table-responsive">
        <Table hover size="sm" className="align-middle">
          <thead>
            <tr>
              <th>{b.columns.name}</th>
              <th>{b.columns.names}</th>
              <th className="text-end">{b.columns.transactions}</th>
              <th className="text-end">{b.columns.spent}</th>
              <th>{b.columns.lastSeen}</th>
            </tr>
          </thead>
          <tbody>
            {data.businesses.length === 0 ? (
              <tr>
                <td colSpan={5} className="text-center text-muted py-4">
                  {filtered ? b.emptyFiltered : b.empty}
                </td>
              </tr>
            ) : (
              data.businesses.map((business) => (
                <BusinessRow key={business.id} business={business} showTotals={showTotals} />
              ))
            )}
          </tbody>
        </Table>
      </div>
      {totalPages > 1 && (
        <div className="d-flex align-items-center gap-2">
          <Button size="sm" variant="outline-secondary" disabled={page <= 1} onClick={() => update({ page: String(page - 1) })}>
            {b.previous}
          </Button>
          <span className="small text-muted">{b.pageOf(page, totalPages)}</span>
          <Button size="sm" variant="outline-secondary" disabled={page >= totalPages} onClick={() => update({ page: String(page + 1) })}>
            {b.next}
          </Button>
        </div>
      )}
    </Container>
  );
}

function BusinessRow({ business, showTotals }: { business: Business; showTotals: boolean }) {
  const { t } = useI18n();
  const b = t.businesses;
  return (
    <tr>
      <td>
        <Link to={`/businesses/${business.id}`}>{business.name}</Link>{" "}
        <Badge bg="light" text="dark" className="border fw-normal">
          {b.kinds[business.kind]}
        </Badge>
        {business.default_subcategory && <div className="small text-muted">{business.default_subcategory.name}</div>}
        {business.notes && <div className="small text-muted fst-italic text-truncate" style={{ maxWidth: 360 }}>{business.notes}</div>}
      </td>
      <td className="small text-muted">{b.namesCount(business.aliases.length, business.locations.length)}</td>
      <td className="text-end" style={{ fontVariantNumeric: "tabular-nums" }}>
        {business.stats.transactions_count}
      </td>
      <td className="text-end text-nowrap" style={{ fontVariantNumeric: "tabular-nums" }}>
        {showTotals ? formatCurrency(business.stats.spent) : t.common.hiddenAmount}
      </td>
      <td className="text-nowrap">{business.stats.last_date ? formatIsoDate(business.stats.last_date) : ""}</td>
    </tr>
  );
}
