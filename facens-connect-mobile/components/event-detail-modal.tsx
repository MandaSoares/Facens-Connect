import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

export type MobileEvent = {
  id: string;
  title: string;
  description: string;
  date: string;
  time: string;
  location: string;
  category: string;
  image?: string;
  organizer?: string;
  spots: number;
  spots_remaining: number;
  is_featured?: boolean;
  is_seed_only?: boolean;
};

type Props = {
  open: boolean;
  event: MobileEvent | null;
  onClose: () => void;
  actionLabel?: string;
  actionDisabled?: boolean;
  onAction?: () => void;
};

export function EventDetailModal({
  open,
  event,
  onClose,
  actionLabel,
  actionDisabled,
  onAction,
}: Props) {
  if (!event) return null;

  const formatEventTime = (time: string) => {
    const [hours = '', minutes = ''] = time.split(':');
    if (!hours || !minutes) return time;

    return `${hours.padStart(2, '0')}:${minutes.padStart(2, '0')}`;
  };

  return (
    <Modal visible={open} animationType="slide" transparent onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={(e) => e.stopPropagation()}>
          <Text style={styles.title}>{event.title}</Text>
          <Text style={styles.description}>{event.description}</Text>

          <View style={styles.infoWrap}>
            <Text style={styles.info}>Data: {event.date}</Text>
            <Text style={styles.info}>Horario: {formatEventTime(event.time)}</Text>
            <Text style={styles.info}>Local: {event.location}</Text>
            <Text style={styles.info}>
              Vagas: {event.spots_remaining}/{event.spots}
            </Text>
          </View>

          {onAction ? (
            <Pressable
              disabled={actionDisabled}
              style={actionDisabled ? styles.actionDisabled : styles.action}
              onPress={onAction}>
              <Text style={styles.actionText}>{actionLabel ?? 'Confirmar'}</Text>
            </Pressable>
          ) : null}

          <Pressable style={styles.closeBtn} onPress={onClose}>
            <Text style={styles.closeText}>Fechar</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(16,24,40,0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    padding: 16,
    gap: 10,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: '#101828',
  },
  description: {
    color: '#475467',
    fontSize: 14,
    lineHeight: 20,
  },
  infoWrap: {
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    padding: 12,
    gap: 4,
  },
  info: {
    color: '#344054',
    fontSize: 13,
  },
  action: {
    marginTop: 8,
    backgroundColor: '#2463eb',
    paddingVertical: 11,
    borderRadius: 10,
    alignItems: 'center',
  },
  actionDisabled: {
    marginTop: 8,
    backgroundColor: '#98a2b3',
    paddingVertical: 11,
    borderRadius: 10,
    alignItems: 'center',
  },
  actionText: {
    color: '#fff',
    fontWeight: '700',
  },
  closeBtn: {
    marginTop: 2,
    paddingVertical: 8,
    alignItems: 'center',
  },
  closeText: {
    color: '#475467',
    fontWeight: '600',
  },
});
