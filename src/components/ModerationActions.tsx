import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Dialog, Portal, Text } from 'react-native-paper';

import { errorMessage } from '../lib/errors';
import { blockAuthor, reportRecipe, type ReportReason } from '../lib/recipes';
import { useToast } from '../lib/toast';

const REASONS: { value: ReportReason; label: string }[] = [
  { value: 'unsafe', label: 'Unsafe to make or eat' },
  { value: 'offensive', label: 'Offensive or abusive' },
  { value: 'spam', label: 'Spam' },
  { value: 'other', label: 'Something else' },
];

type Props = { userId: string; recipeId: string; authorId: string; onBlocked: () => void };

/** Report a public recipe, or stop seeing anything by its author. */
export function ModerationActions({ userId, recipeId, authorId, onBlocked }: Props) {
  const toast = useToast();
  const [dialog, setDialog] = useState<'report' | 'block' | null>(null);
  const close = () => setDialog(null);

  const run = async (action: () => Promise<void>) => {
    close();
    try {
      await action();
    } catch (e) {
      toast(errorMessage(e));
    }
  };

  const report = (reason: ReportReason) =>
    run(async () => {
      const result = await reportRecipe(userId, recipeId, reason);
      toast(result === 'reported' ? 'Thanks. We will review it.' : 'You already reported this recipe.');
    });

  const block = () =>
    run(async () => {
      await blockAuthor(userId, authorId);
      toast('Author blocked');
      onBlocked();
    });

  return (
    <View style={styles.row}>
      <Button icon="flag-outline" onPress={() => setDialog('report')}>
        Report
      </Button>
      <Button icon="account-cancel-outline" onPress={() => setDialog('block')}>
        Block author
      </Button>
      <Portal>
        <Dialog visible={dialog === 'report'} onDismiss={close} style={styles.dialog}>
          <Dialog.Title>Why are you reporting this?</Dialog.Title>
          <Dialog.Content>
            {REASONS.map((reason) => (
              <Button key={reason.value} onPress={() => report(reason.value)}>
                {reason.label}
              </Button>
            ))}
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={close}>Cancel</Button>
          </Dialog.Actions>
        </Dialog>
        <Dialog visible={dialog === 'block'} onDismiss={close} style={styles.dialog}>
          <Dialog.Title>Block this author?</Dialog.Title>
          <Dialog.Content>
            <Text variant="bodyMedium">You won&apos;t see any of their recipes. You can unblock from the feed.</Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={close}>Cancel</Button>
            <Button onPress={block}>Yes, block</Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
  dialog: { width: '90%', maxWidth: 420, alignSelf: 'center' },
});
