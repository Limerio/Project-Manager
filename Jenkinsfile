pipeline {
  agent {
    kubernetes {
      yaml '''
apiVersion: v1
kind: Pod
spec:
  containers:
  - name: kubectl
    image: alpine/k8s:1.31.2
    imagePullPolicy: IfNotPresent
    command: ["sleep"]
    args: ["99d"]
    volumeMounts:
    - name: server-secrets
      mountPath: /root/secrets
      readOnly: true
  volumes:
  - name: server-secrets
    hostPath:
      path: /root/secrets
      type: DirectoryOrCreate
'''
    }
  }

  options {
    disableConcurrentBuilds()
    skipDefaultCheckout()
  }

  environment {
    KUBE_NAMESPACE = 'project-manager'
    BACKEND_IMAGE  = 'ghcr.io/vrylyth/project-manager-backend'
    FRONTEND_IMAGE = 'ghcr.io/vrylyth/project-manager-frontend'
    IMAGE_TAG      = 'latest'
    DEPLOY_REPO    = 'https://github.com/Vrylyth/Deploy.git'
    DEPLOY_BRANCH  = 'main'
    DEPLOY_DIR     = 'deploy-repo'
    K8S_DIR        = 'project-manager/k8s'
    SECRETS_FILE   = '/root/secrets/project-manager.yaml'
  }

  stages {
    stage('Checkout deploy manifests') {
      steps {
        script {
          def credsId = scm.userRemoteConfigs[0].credentialsId
          dir(env.DEPLOY_DIR) {
            checkout([
              $class: 'GitSCM',
              branches: [[name: "*/${env.DEPLOY_BRANCH}"]],
              userRemoteConfigs: [[
                url: env.DEPLOY_REPO,
                credentialsId: credsId
              ]]
            ])
          }
        }
      }
    }

    stage('Deploy to Kubernetes') {
      steps {
        container('kubectl') {
          withCredentials([
            file(credentialsId: 'kubeconfig', variable: 'KUBECONFIG')
          ]) {
            sh """
              set -e
              test -d "${DEPLOY_DIR}/${K8S_DIR}"
              test -f "${SECRETS_FILE}"

              kubectl apply -f ${DEPLOY_DIR}/${K8S_DIR}/namespace.yaml
              kubectl apply -f "${SECRETS_FILE}"
              kubectl apply -f ${DEPLOY_DIR}/${K8S_DIR}/configmap.yaml
              kubectl apply -f ${DEPLOY_DIR}/${K8S_DIR}/postgres.yaml
              kubectl apply -f ${DEPLOY_DIR}/${K8S_DIR}/rustfs.yaml
              kubectl apply -f ${DEPLOY_DIR}/${K8S_DIR}/backend.yaml
              kubectl apply -f ${DEPLOY_DIR}/${K8S_DIR}/frontend.yaml
              kubectl apply -f ${DEPLOY_DIR}/${K8S_DIR}/ingress.yaml

              kubectl -n ${KUBE_NAMESPACE} set image deployment/backend \\
                backend=${BACKEND_IMAGE}:${IMAGE_TAG}
              kubectl -n ${KUBE_NAMESPACE} set image deployment/frontend \\
                frontend=${FRONTEND_IMAGE}:${IMAGE_TAG}

              kubectl -n ${KUBE_NAMESPACE} rollout status deployment/backend --timeout=180s
              kubectl -n ${KUBE_NAMESPACE} rollout status deployment/frontend --timeout=180s
            """
          }
        }
      }
    }
  }

  post {
    always {
      deleteDir()
    }
  }
}
