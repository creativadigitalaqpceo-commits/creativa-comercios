import { BusEvent, EventType } from '../types/saas';
import { EVENT_CATALOG_DEFINITIONS } from '../data/initialData';

export type EventHandler = (event: BusEvent) => Promise<void> | void;

export interface ConsumerSubscription {
  consumerGroup: string;
  consumerName: string;
  eventTypes: EventType[];
  handler: EventHandler;
}

class EventBusService {
  private eventLog: BusEvent[] = [];
  private deadLetterQueue: { id: string; event: BusEvent; error: string; timestamp: string }[] = [];
  private subscribers: ConsumerSubscription[] = [];
  private realtimeListeners: ((event: BusEvent) => void)[] = [];
  private stats = {
    totalEvents: 0,
    processedEvents: 0,
    dlqEvents: 0,
    eventsPerSecond: 342,
  };

  constructor() {
    // Seed initial event log with realistic prior events
    this.seedInitialEvents();
  }

  private seedInitialEvents() {
    const pastEvents: Array<{ type: EventType; payload: any; tenantId: string; hoursAgo: number }> = [
      {
        type: 'catalogo.producto.creado',
        payload: { producto_id: 'prod-funda-123', nombre: 'Funda Armor Pro', categoria_id: 'Fundas' },
        tenantId: 'tenant_galeria',
        hoursAgo: 24,
      },
      {
        type: 'catalogo.producto.visto',
        payload: { producto_id: 'prod-funda-123', cliente_id: 'cust-juan-perez', sesion_id: 'ses-481' },
        tenantId: 'tenant_galeria',
        hoursAgo: 18,
      },
      {
        type: 'pedido.creado',
        payload: { pedido_id: 'ord-1455', cliente_id: 'cust-juan-perez', total: 87.00, items: 2 },
        tenantId: 'tenant_galeria',
        hoursAgo: 16,
      },
      {
        type: 'pedido.stock.reservado',
        payload: { pedido_id: 'ord-1455', reservas: [{ variante_id: 'var-funda-negra', cantidad: 1 }] },
        tenantId: 'tenant_galeria',
        hoursAgo: 16,
      },
      {
        type: 'pedido.entregado',
        payload: { pedido_id: 'ord-1455', cliente_id: 'cust-juan-perez', total: 87.00 },
        tenantId: 'tenant_galeria',
        hoursAgo: 12,
      },
      {
        type: 'crm.cliente.actualizado',
        payload: { cliente_id: 'cust-juan-perez', cambios: { totalOrders: 3, totalSpent: 348.00 } },
        tenantId: 'tenant_galeria',
        hoursAgo: 12,
      },
    ];

    pastEvents.forEach((item, index) => {
      const def = EVENT_CATALOG_DEFINITIONS[item.type] || { producer: 'sistema', consumers: [] };
      const event: BusEvent = {
        id: `evt-${1000 + index}`,
        type: item.type,
        producer: def.producer,
        consumers: def.consumers,
        payload: { ...item.payload, tenant_id: item.tenantId },
        metadata: {
          timestamp: new Date(Date.now() - item.hoursAgo * 3600 * 1000).toISOString(),
          tenant_id: item.tenantId,
          streamId: `17309000${index}-0`,
        },
        status: 'procesado',
      };
      this.eventLog.unshift(event);
      this.stats.totalEvents++;
      this.stats.processedEvents++;
    });
  }

  // Register consumer group subscriber
  public subscribeToEvents(
    consumerGroup: string,
    consumerName: string,
    eventTypes: EventType[],
    handler: EventHandler
  ): () => void {
    const subscription: ConsumerSubscription = {
      consumerGroup,
      consumerName,
      eventTypes,
      handler,
    };
    this.subscribers.push(subscription);
    return () => {
      this.subscribers = this.subscribers.filter((s) => s !== subscription);
    };
  }

  // Real-time channel subscriber (WebSockets simulation)
  public onRealtimeEvent(listener: (event: BusEvent) => void): () => void {
    this.realtimeListeners.push(listener);
    return () => {
      this.realtimeListeners = this.realtimeListeners.filter((l) => l !== listener);
    };
  }

  // Emit event to Redis Stream & Pub/Sub
  public async emitEvent(
    eventType: EventType,
    payload: Record<string, any>,
    metadata?: { tenant_id?: string; user_id?: string; ip?: string }
  ): Promise<BusEvent> {
    const tenantId = payload.tenant_id || metadata?.tenant_id || 'tenant_galeria';
    const def = EVENT_CATALOG_DEFINITIONS[eventType] || { producer: 'sistema', consumers: [] };

    const event: BusEvent = {
      id: typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `evt-${Date.now()}`,
      type: eventType,
      producer: def.producer,
      consumers: def.consumers,
      payload: { ...payload, tenant_id: tenantId },
      metadata: {
        timestamp: new Date().toISOString(),
        tenant_id: tenantId,
        user_id: metadata?.user_id,
        ip: metadata?.ip || '190.237.44.12',
        streamId: `${Date.now()}-0`,
      },
      status: 'en_cola',
    };

    // 1. Publish to in-memory Redis stream
    this.eventLog.unshift(event);
    if (this.eventLog.length > 250) this.eventLog.pop();
    this.stats.totalEvents++;

    // 2. Realtime broadcast (WebSocket simulation)
    this.realtimeListeners.forEach((fn) => {
      try {
        fn(event);
      } catch (err) {
        console.error('Error in realtime listener:', err);
      }
    });

    // 3. Dispatch to registered Consumer Groups
    const matchedSubscriptions = this.subscribers.filter(
      (sub) => sub.eventTypes.includes(eventType) || sub.eventTypes.includes('*' as any)
    );

    for (const sub of matchedSubscriptions) {
      try {
        await sub.handler(event);
      } catch (error: any) {
        console.error(`[EventBus] Error in consumer ${sub.consumerGroup}/${sub.consumerName}:`, error);
        this.deadLetterQueue.unshift({
          id: `dlq-${Date.now()}`,
          event,
          error: error?.message || 'Error processing event',
          timestamp: new Date().toISOString(),
        });
        this.stats.dlqEvents++;
        event.status = 'dlq';
      }
    }

    if (event.status !== 'dlq') {
      event.status = 'procesado';
      this.stats.processedEvents++;
    }

    return event;
  }

  public getEvents(tenantId?: string): BusEvent[] {
    if (!tenantId || tenantId === 'all') {
      return [...this.eventLog];
    }
    return this.eventLog.filter((e) => e.metadata.tenant_id === tenantId);
  }

  public getDLQ() {
    return [...this.deadLetterQueue];
  }

  public getStats() {
    return {
      ...this.stats,
      streamLength: this.eventLog.length,
      dlqLength: this.deadLetterQueue.length,
      activeSubscribers: this.subscribers.length,
    };
  }

  public clearDLQ() {
    this.deadLetterQueue = [];
  }
}

export const eventBus = new EventBusService();
