# Run the lease simulator on AWS Batch Spot

This trial runs the [lease search](lease_simulation.md) as a two-child
[Batch array job](https://docs.aws.amazon.com/batch/latest/userguide/array_jobs.html).
Each child prints its range and 14 counts. Compare both rows to local
runs and their sum to the full search. If Spot reclaims a host, Batch
can retry the child once. Count each range only once.

Use this to test scheduling and result collection. Both children can run
on one machine. The simulator uses a virtual clock and never contacts a
build coordinator. The dependent proofs still run in the
[handoff suite](tests/handoff.lyr). This small search takes less time
locally than provisioning a worker.

Nobody has run this on AWS. Only the containers and a mock endpoint were checked, and no
trial is planned: it costs money and can show neither a faster build nor a takeover by
another host. Whoever pays for an account can follow the steps. A trial that decides
something needs a real build as its load, with the [shared cache](shared_cache.md)
between two hosts.

## Build and check the image locally

Start in a clean, trusted checkout on Linux x86-64 or Apple silicon.
Run [`./x boot`](../../README.md#get-started) at the repository root first.
Use a fresh Bash session for all the blocks below. You need Git, file,
awk, Docker with Buildx and support for running `linux/amd64` containers.

The [joiner](../../.x/join.sh), C0, the [lifter](../../coda/lift/README.md)
and the [Linux backend](../../coda/targets/README.md) produce a static ELF.
Only the executable, a shell entry point and the Dockerfile enter the
build context. No checkout, AWS credentials or shared cache is needed
inside the container.

```bash
set -euo pipefail
rev=$(git rev-parse HEAD)
dir=$(mktemp -d .work/batch.XXXXXXXX)
mkdir "$dir/image"
lyr=$(cat .work/boot-path)
tools=$(dirname "$lyr")/workspace-tools
sim=lyren/build/tests/lease_sim_main.lyr
printf '0 262144\n' | "$lyr" exec --dialect s0 "$sim" > "$dir/reference"
bash .x/join.sh "$sim" | "$tools/c0" | "$tools/lift" |
  "$tools/x64_linux" > "$dir/image/sim"
chmod 755 "$dir/image/sim"
file "$dir/image/sim"

cat > "$dir/image/run.sh" <<'SH'
set -eu
case "${AWS_BATCH_JOB_ARRAY_INDEX:-}" in
  0) range='0 131072' ;;
  1) range='131072 262144' ;;
  *) exit 64 ;;
esac
counts=$(printf '%s\n' "$range" | /sim)
printf '%s %s\n' "$range" "$counts"
SH

cat > "$dir/image/Dockerfile" <<'DOCKER'
FROM busybox:1.37.0-musl
COPY sim run.sh /
USER 65534:65534
CMD ["/bin/sh", "/run.sh"]
DOCKER

image="lyren-sim:$rev"
docker buildx build --load --platform linux/amd64 --provenance=false \
  -t "$image" "$dir/image"
for i in 0 1; do
  docker run --rm --platform linux/amd64 --network none \
    -e AWS_BATCH_JOB_ARRAY_INDEX="$i" "$image" > "$dir/local.$i"
done
```

Expect `file` to identify a 64-bit x86-64 ELF. A missing or unknown
index exits with status 64. If Docker reports an executable format error,
check amd64 emulation or use an x86-64 Linux host.

```bash
check_ranges() {
  awk '
    FNR != 1 {exit 1}
    NR == 1 && ($1 != 0 || $2 != 131072) {exit 1}
    NR == 2 && ($1 != 131072 || $2 != 262144) {exit 1}
    NF != 16 {exit 1}
    {
      n = 0
      for (k = 3; k <= 16; k++) {
        if ($k !~ /^[0-9]+$/) exit 1
        n += $k
        total[k] += $k
      }
      if (n != 131072) exit 1
    }
    END {
      if (NR != 2) exit 1
      for (k = 3; k <= 16; k++) printf "%d%s", total[k], (k == 16 ? "\n" : " ")
    }
  ' "$1.0" "$1.1" > "$1.sum" || return 1
  cmp "$dir/reference" "$1.sum"
}
check_ranges "$dir/local"
```

Success is silent. The result in `$dir/local.sum` must be exactly

```text
64 192 473 7448 596 50928 4591 2123 891 7883 244 14669 86021 86021
```

## Prepare a disposable queue

The remaining steps use **billable AWS resources**. Use AWS CLI v2, jq
and a sandbox account. Choose a region with EC2 Spot quota. The example
uses Tokyo. Confirm the caller and use the same account and region in the
console. Run one command at a time. On failure stop and inspect the error.
Keep the printed name, definition ARN and job ID for [cleanup](#clean-up).

```bash
set +e  # Keep the session available for cleanup if a cloud command fails.
export AWS_REGION=ap-northeast-1 AWS_PAGER=""
aws sts get-caller-identity
name="lyren-sim-$(date -u +%Y%m%d%H%M%S)"
group="/aws/batch/$name"
printf '%s\n' "$name"
```

In the [Batch console](https://console.aws.amazon.com/batch/), create a
[managed EC2 compute environment](https://docs.aws.amazon.com/batch/latest/userguide/create-compute-environment-managed-ec2.html)
for Amazon ECS. Use the printed name for both the environment and its
[EC2 job queue](https://docs.aws.amazon.com/batch/latest/userguide/create-job-queue-ec2.html).

| Setting | Trial value |
| --- | --- |
| Capacity | Spot only, `SPOT_PRICE_CAPACITY_OPTIMIZED` |
| Instance types | `c6i.large`, `c6a.large` or other available two-vCPU x86-64 types |
| Minimum, desired, maximum vCPUs | 0, 0, 2 |
| Network | Existing subnets in two zones with outbound access to ECS, ECR, S3 and CloudWatch Logs. No inbound rule is needed for the job. |
| Roles | Batch service-linked role, [ECS instance profile](https://docs.aws.amazon.com/batch/latest/userguide/instance_IAM_role.html) and Spot Fleet role with `AmazonEC2SpotFleetTaggingRole` |
| Queue | Enabled, priority 1, only this environment at order 1 |

The operator needs permission to pass the roles and manage the trial
queue, compute environment, job definitions, jobs, repository and logs.
The instance profile must allow image pulls and log writes. The job
itself has no task role. Wait for both the environment and the queue to
be `VALID` and `ENABLED`. Batch can exceed
[`maxvCpus`](https://docs.aws.amazon.com/batch/latest/APIReference/API_ComputeResource.html)
by one instance. This setting is not a spending limit. EC2, storage,
networking and logs can incur charges even on a failed run.

## Publish one image and register one revision

Create a private [ECR repository](https://docs.aws.amazon.com/AmazonECR/latest/userguide/docker-push-ecr-image.html)
for this trial. Use a separate [log group](https://docs.aws.amazon.com/batch/latest/userguide/using_awslogs.html)
with one day of retention. Check that the printed reference ends in
`@sha256:` followed by 64 hex digits before registering the job.

```bash
repo=$(aws ecr create-repository --repository-name "$name" \
  --image-tag-mutability IMMUTABLE --query repository.repositoryUri --output text)
registry=${repo%%/*}
aws ecr get-login-password | docker login --username AWS --password-stdin "$registry"
docker tag "$image" "$repo:$rev"
docker push "$repo:$rev"
digest=$(aws ecr describe-images --repository-name "$name" \
  --image-ids imageTag="$rev" --query 'imageDetails[0].imageDigest' --output text)
printf '%s@%s\n' "$repo" "$digest"
aws logs create-log-group --log-group-name "$group"
aws logs put-retention-policy --log-group-name "$group" --retention-in-days 1
```

The job definition uses the image digest and its default command.
Allow [one retry for host loss](https://docs.aws.amazon.com/batch/latest/userguide/bestpractice6.html).
A simulator error must fail the child. The
[120-second timeout](https://docs.aws.amazon.com/batch/latest/userguide/job_timeouts.html)
applies to each running attempt. Queue and instance startup time are extra.

```bash
jq -n --arg image "$repo@$digest" --arg group "$group" --arg region "$AWS_REGION" '
  {image: $image, resourceRequirements: [
    {type:"VCPU",value:"1"}, {type:"MEMORY",value:"512"}
  ], logConfiguration: {logDriver:"awslogs", options: {
    "awslogs-region":$region, "awslogs-group":$group
  }}}' > "$dir/container.json"
definition=$(aws batch register-job-definition --job-definition-name "$name" \
  --type container --platform-capabilities EC2 \
  --container-properties "file://$dir/container.json" \
  --timeout attemptDurationSeconds=120 --retry-strategy '{
    "attempts":2,"evaluateOnExit":[
      {"onStatusReason":"Host EC2*","action":"RETRY"},
      {"onReason":"*","action":"EXIT"}
    ]}' --query jobDefinitionArn --output text)
printf '%s\n' "$definition"
```

## Submit and compare

Submit once. Save the parent ID. If the client loses its connection
during submission, look for the job by name before submitting again.

```bash
job=$(aws batch submit-job --job-name "$name" --job-queue "$name" \
  --job-definition "$definition" --array-properties size=2 \
  --query jobId --output text)
printf '%s\n' "$job"
```

Repeat only this status query until the parent and both children show
`SUCCEEDED` or a job fails. The parent may stay `PENDING` while its
children run. If no capacity arrives in ten minutes, [stop the trial](#clean-up).

```bash
aws batch describe-jobs --jobs "$job" "$job:0" "$job:1" \
  --query 'jobs[].[jobId,status,statusReason,container.logStreamName]' --output table
```

Read only the successful attempt of each child by ID. Keep each result
in a separate file and compare it to the matching local run. Never sum
all streams for the queue. A retried attempt can also have produced output.

```bash
fetch_range() {
  local stream
  stream=$(aws batch describe-jobs --jobs "$job:$1" --output json |
    jq -er '.jobs[0] | select(.status == "SUCCEEDED") |
      .container.logStreamName // .attempts[-1].container.logStreamName') || return 1
  aws logs get-log-events --log-group-name "$group" --log-stream-name "$stream" \
    --start-from-head --output json |
    jq -er 'if (.events | length) == 1 then .events[0].message
            else error("expected one result") end' > "$dir/aws.$1" || return 1
  cmp "$dir/local.$1" "$dir/aws.$1"
}
fetch_range 0 && fetch_range 1 && check_ranges "$dir/aws" && echo "Matched $job"
```

Expect `Matched` followed by the parent ID. On an empty stream, wait for
log delivery and repeat the reads. For a missing, duplicate or different
row, keep the logs and compare the image digest, index and local output.
For `FAILED`, inspect the child status reason, exit code and attempt logs.
If the job stays `RUNNABLE`, check Spot capacity, quota, instance profile
and network access.

## Clean up

Run cleanup after success or failure. Use only the names and IDs from
this trial. Skip resources that were never created.

1. If still active, stop the parent and wait for the children to finish.
   The [termination request](https://docs.aws.amazon.com/batch/latest/APIReference/API_TerminateJob.html)
   also cancels queued work.

   ```bash
   aws batch terminate-job --job-id "$job" --reason "End lease simulation trial"
   ```

2. In the console, disable and delete the trial queue. Wait for it to
   disappear. Disable and [delete the compute environment](https://docs.aws.amazon.com/batch/latest/APIReference/API_DeleteComputeEnvironment.html).
   Verify that its EC2 instances terminate.
3. After saving any logs you need, deregister the exact revision and
   delete the trial log group, image and empty repository. Inspect any
   ECR `failures` before proceeding. Leave shared roles and networks alone.

```bash
aws batch deregister-job-definition --job-definition "$definition"
aws logs delete-log-group --log-group-name "$group"
aws ecr batch-delete-image --repository-name "$name" --image-ids imageDigest="$digest"
aws ecr delete-repository --repository-name "$name"
```
