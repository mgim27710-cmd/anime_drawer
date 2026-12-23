import { describeCardRepositoryContract } from './card-repository.contract';
import { InMemoryCardRepository } from './in-memory-card-repository';

describeCardRepositoryContract('InMemoryCardRepository', (now) => ({ repo: new InMemoryCardRepository(now) }));
