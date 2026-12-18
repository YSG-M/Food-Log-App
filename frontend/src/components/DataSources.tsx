import { ExternalLink } from 'lucide-react';
import { DATA_SOURCES } from '../lib/dataSources';
import '../styles/data-sources.css';

export function DataSources() {
  return (
    <section className="data-sources" data-section="data-sources" aria-labelledby="data-sources-title">
      <h2 className="section-title" id="data-sources-title">
        数据来源与许可
      </h2>
      <ul className="ui-list" role="list">
        {DATA_SOURCES.map(({ id, title, notice, link }) => (
          <li key={id} data-source-id={id}>
            <h3>{title}</h3>
            <p className="fine">{notice}</p>
            {link && (
              <a href={link.href} target="_blank" rel="noopener noreferrer">
                <span>{link.label}</span>
                <ExternalLink size={15} aria-hidden="true" />
              </a>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
